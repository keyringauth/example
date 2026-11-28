/**
 * The production build, as it answers: `npm run test:build` builds the app,
 * then this starts .output/server/index.mjs itself (not `npm start`, so
 * nothing server.mjs sets helps), in front of a stand-in for Laravel, and
 * checks the headers each kind of response is sent with. Run with Node's
 * own test runner, which strips the types from the one file it imports.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { connect } from 'node:net';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { emailedLinkRoutes } from '../app/lib/emailed-links.ts';

const entry = fileURLToPath(
    new URL('../.output/server/index.mjs', import.meta.url),
);

const guest = {
    name: 'App',
    auth: { user: null },
    replaceRecoveryCodes: false,
    sidebarOpen: true,
};

/** What the stand-in for Laravel was asked for. */
const asked = [];

const laravel = createServer((req, res) => {
    asked.push(req.url);
    res.setHeader('content-type', 'application/json');
    res.setHeader('set-cookie', 'session=abc; path=/; httponly');

    if (req.url === '/api/me') {
        res.end(JSON.stringify(guest));
    } else if (req.url === '/login') {
        res.end(
            JSON.stringify({
                page: 'login',
                props: { canResetPassword: true, canRegister: true },
            }),
        );
    } else {
        res.statusCode = 500;
        res.end('{"message":"Server Error"}');
    }
});

/** The built server, started as `node .output/server/index.mjs`. */
function start(env) {
    const server = spawn(process.execPath, [entry], {
        env: { PATH: process.env.PATH, PORT: '0', ...env },
        stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';

    server.stdout.on('data', (chunk) => (output += chunk));
    server.stderr.on('data', (chunk) => (output += chunk));

    return { server, output: () => output };
}

let frontend;
let origin;

before(async () => {
    assert.ok(existsSync(entry), 'Build the app first: npm run test:build.');

    laravel.listen(0, '127.0.0.1');
    await once(laravel, 'listening');

    frontend = start({
        LARAVEL_URL: `http://127.0.0.1:${laravel.address().port}`,
        FRONTEND_URL: 'http://localhost:3000',
    });

    for (let tries = 0; tries < 100 && !origin; tries++) {
        origin = /Listening on (http:\/\/\S+)/.exec(frontend.output())?.[1];
        await new Promise((done) => setTimeout(done, 100));
    }

    assert.ok(origin, `The server didn't start:\n${frontend.output()}`);
});

after(() => {
    frontend?.server.kill();
    laravel.close();
});

/**
 * Send `request` as it is on a socket of its own, and resolve with what
 * comes back before the server closes it (or `wait` passes).
 */
async function raw(request, wait = 30_000) {
    const { hostname, port } = new URL(origin);
    const socket = connect(Number(port), hostname.replace(/^\[|\]$/g, ''));
    let answer = '';

    socket.setEncoding('utf8');
    socket.on('data', (chunk) => (answer += chunk));
    socket.on('error', () => {});
    socket.write(request);

    const timer = setTimeout(() => socket.destroy(), wait);

    await once(socket, 'close');
    clearTimeout(timer);

    return answer;
}

/** A request as a browser sends it, by default. */
async function get(path, headers = { accept: 'text/html' }) {
    asked.length = 0;

    const response = await fetch(new URL(path, origin), {
        headers,
        redirect: 'manual',
    });

    return { response, body: await response.text() };
}

function assertPageHeaders(response, { referrer = 'same-origin' } = {}) {
    const headers = response.headers;

    assert.equal(headers.get('x-frame-options'), 'DENY');
    assert.equal(headers.get('x-content-type-options'), 'nosniff');
    assert.equal(headers.get('referrer-policy'), referrer);
    assert.equal(
        headers.get('cross-origin-opener-policy'),
        'same-origin-allow-popups',
    );
    assert.equal(headers.get('x-powered-by'), null);
}

void describe('the built server', () => {
    void test('listens on loopback without HOST, and without npm start', () => {
        assert.match(origin, /^http:\/\/(127\.0\.0\.1|\[::1\]):\d+$/);
    });

    void test('warns as it starts that no proxy is trusted', () => {
        assert.match(frontend.output(), /FRONTEND_TRUSTED_PROXIES is empty/);
    });

    void test('stops at once without LARAVEL_URL and FRONTEND_URL, whatever NODE_ENV says', async () => {
        const { server, output } = start({ NODE_ENV: 'development' });
        const [code] = await once(server, 'exit');

        assert.notEqual(code, 0);
        assert.match(output(), /Set LARAVEL_URL/);
    });

    void test('sends a page with the security headers, never cached', async () => {
        const { response, body } = await get('/login');

        assert.equal(response.status, 200);
        assert.match(body, /<form/);
        assertPageHeaders(response);
        assert.equal(
            response.headers.get('cache-control'),
            'no-store, private',
        );
    });

    void test("sends a middleware's redirect with them too", async () => {
        const { response } = await get('/dashboard');

        assert.equal(response.status, 302);
        assert.equal(
            response.headers.get('location'),
            '/login?redirect=%2Fdashboard',
        );
        assertPageHeaders(response);
        assert.equal(
            response.headers.get('cache-control'),
            'no-store, private',
        );
    });

    void test('sends the error page with them, never cached', async () => {
        const { response, body } = await get('/forgot-password');

        assert.equal(response.status, 500);
        assert.match(body, /Something went wrong/);
        assertPageHeaders(response);
        assert.equal(
            response.headers.get('cache-control'),
            'no-store, private',
        );
    });

    void test('answers JSON errors without the host a forwarded header names', async () => {
        const { response, body } = await get('/nowhere?x=1', {
            accept: 'application/json',
            'x-forwarded-host': 'evil.example',
            'x-forwarded-proto': 'https',
        });

        assert.equal(response.status, 404);
        assert.equal(JSON.parse(body).url, '/nowhere?x=1');
        assert.doesNotMatch(body, /evil\.example/);
        assert.equal(
            response.headers.get('cache-control'),
            'no-store, private',
        );
        assert.equal(response.headers.get('x-powered-by'), null);
    });

    // Vue Router matches a path whatever its case, and Nuxt folds the case
    // of the route rules to match, so /Reset-Password/<token> opens the
    // page with its rules too, never rendered on the server without them.
    void test('renders the pages emailed links open in the browser only, with no referrer', async () => {
        const paths = emailedLinkRoutes.flatMap((route) => {
            const path = route.replaceAll('*', 'x');

            return [
                path,
                path.replace(/(?<=\/)[a-z]/g, (letter) => letter.toUpperCase()),
                path.toUpperCase(),
                `${path}/`,
            ];
        });

        for (const path of paths) {
            const { response, body } = await get(path);

            assert.equal(response.status, 200, path);
            assertPageHeaders(response, { referrer: 'no-referrer' });
            assert.equal(response.headers.get('cache-control'), 'no-store');
            // Nothing rendered on the server, and nothing asked of Laravel.
            assert.match(body, /<div id="__nuxt"><\/div>/, path);
            assert.deepEqual(asked, [], path);
        }
    });

    void test('answers a path no page matches with a 404, without asking Laravel', async () => {
        const { response } = await get('/wp-login.php');

        assert.equal(response.status, 404);
        assert.equal(asked.length, 0);
    });

    void test('refuses a body over 256 KiB with a 413, without calling Laravel', async () => {
        asked.length = 0;

        const response = await fetch(new URL('/backend/login', origin), {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: new Uint8Array(256 * 1024 + 1),
        });

        assert.equal(response.status, 413);
        assert.equal(asked.length, 0);
    });

    void test('answers a body that stalls with a 408 within 15 seconds, and closes the connection', async () => {
        asked.length = 0;

        const started = Date.now();
        const answer = await raw(
            'POST /backend/login HTTP/1.1\r\n' +
                'Host: localhost\r\n' +
                'Content-Type: application/json\r\n' +
                'Content-Length: 100\r\n\r\n' +
                '{"email":',
        );

        assert.match(answer, /^HTTP\/1\.1 408 /);
        assert.ok(Date.now() - started < 20_000, `${Date.now() - started}ms`);
        assert.equal(asked.length, 0);
    });

    void test('closes a connection whose headers never finish, within 15 seconds', async () => {
        const started = Date.now();
        const answer = await raw('GET /login HTTP/1.1\r\nHost: localhost\r\n');

        assert.match(answer, /^HTTP\/1\.1 408 /);
        assert.ok(Date.now() - started < 16_000, `${Date.now() - started}ms`);
    });
});
