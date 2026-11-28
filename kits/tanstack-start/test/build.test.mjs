/**
 * The production build, as it answers: `vp build`, then this starts
 * server.mjs (what `npm start` runs) in front of a stand-in for Laravel,
 * and checks how it starts and what it sends on. Run with Node's own test
 * runner: `vp build && node --test test/build.test.mjs`.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { connect } from 'node:net';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const server = fileURLToPath(new URL('../server.mjs', import.meta.url));
const built = fileURLToPath(
    new URL('../dist/server/server.js', import.meta.url),
);

const guest = { name: 'App', auth: { user: null }, sidebarOpen: true };

/** What the stand-in for Laravel was asked for, with the headers it got. */
const asked = [];

const laravel = createServer((req, res) => {
    asked.push({ url: req.url, headers: req.headers });
    res.setHeader('content-type', 'application/json');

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
        res.statusCode = 404;
        res.end('{"message":"Not Found"}');
    }
});

/** The built server, started as `node server.mjs`, on any free port. */
function start(env) {
    const child = spawn(process.execPath, [server], {
        env: { PATH: process.env.PATH, HOST: '127.0.0.1', PORT: '0', ...env },
        stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';

    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));

    return { child, output: () => output };
}

let frontend;
let origin;

before(async () => {
    assert.ok(existsSync(built), 'Build the app first: vp build.');

    laravel.listen(0, '127.0.0.1');
    await once(laravel, 'listening');

    frontend = start({
        LARAVEL_URL: `http://127.0.0.1:${laravel.address().port}`,
        FRONTEND_URL: 'http://localhost:3000',
    });

    for (let tries = 0; tries < 100 && !origin; tries++) {
        origin = /Listening on:? (http:\/\/[^\s/]+)/.exec(
            frontend.output(),
        )?.[1];
        await new Promise((done) => setTimeout(done, 100));
    }

    assert.ok(origin, `The server didn't start:\n${frontend.output()}`);
});

after(() => {
    frontend?.child.kill();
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

void describe('the built server', () => {
    void test('warns as it starts that no proxy is trusted', () => {
        assert.match(frontend.output(), /FRONTEND_TRUSTED_PROXIES is empty/);
    });

    void test('stops at once without LARAVEL_URL and FRONTEND_URL, whatever NODE_ENV says', async () => {
        for (const NODE_ENV of ['development', 'test', 'production']) {
            const { child, output } = start({ NODE_ENV });
            // One that starts anyway is stopped, and fails, rather than hangs.
            const timer = setTimeout(() => child.kill(), 5000);
            const [code] = await once(child, 'exit');

            clearTimeout(timer);

            assert.notEqual(code, 0, NODE_ENV);
            assert.match(output(), /Set LARAVEL_URL/, NODE_ENV);
        }
    });

    void test('sends a page with the security headers, never cached', async () => {
        const { response, body } = await get('/login');

        assert.equal(response.status, 200);
        assert.match(body, /<form/);
        assert.equal(response.headers.get('x-frame-options'), 'DENY');
        assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
        assert.equal(response.headers.get('referrer-policy'), 'same-origin');
        assert.equal(
            response.headers.get('cross-origin-opener-policy'),
            'same-origin-allow-popups',
        );
        assert.equal(
            response.headers.get('cache-control'),
            'no-store, private',
        );
    });

    // Laravel answers for FRONTEND_URL's host as a trusted proxy sends it
    // in X-Forwarded-Host, while the Host header is Laravel's own address.
    void test("passes /backend on to Laravel with FRONTEND_URL's host, never the browser's", async () => {
        const { response, body } = await get('/backend/api/me', {
            accept: 'application/json',
            'x-forwarded-host': 'evil.example',
            'x-forwarded-proto': 'https',
        });

        assert.equal(response.status, 200);
        assert.deepEqual(JSON.parse(body), guest);
        assert.equal(asked.length, 1);

        const { url, headers } = asked[0];

        assert.equal(url, '/api/me');
        assert.equal(headers.host, `127.0.0.1:${laravel.address().port}`);
        assert.equal(headers['x-forwarded-host'], 'localhost:3000');
        assert.equal(headers['x-forwarded-proto'], 'http');
        assert.equal(headers['x-forwarded-prefix'], '/backend');
    });

    void test('answers a path no route matches with a 404, without asking Laravel', async () => {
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
