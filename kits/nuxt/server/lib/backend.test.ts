import { createApp, toNodeListener } from 'h3';
import { createServer, request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, test } from 'vite-plus/test';

/**
 * The proxy as Nitro runs it: the middleware in a real h3 app on a real
 * socket, in front of a stand-in for Laravel, so what h3 does with the
 * request and the answer (headers it reads, cookies it sends back) is
 * covered too, and not only lib/proxy.ts.
 */

type Seen = {
    method: string;
    url: string;
    headers: Record<string, string | string[] | undefined>;
    body: number;
};

let laravel: Server;
let frontend: Server;
let frontendPort: number;
const seen: Seen[] = [];

function listen(server: Server): Promise<number> {
    return new Promise((done) =>
        server.listen(0, '127.0.0.1', () =>
            done((server.address() as AddressInfo).port),
        ),
    );
}

/** A raw request, so any header (and any Host) can be sent as it is. */
function send(
    path: string,
    {
        method = 'GET',
        headers = {},
        body,
    }: {
        method?: string;
        headers?: Record<string, string>;
        body?: Buffer;
    } = {},
): Promise<{
    status: number;
    headers: Record<string, string | string[] | undefined>;
    body: string;
}> {
    return new Promise((done, failed) => {
        const outgoing = request(
            {
                host: '127.0.0.1',
                port: frontendPort,
                path,
                method,
                headers,
            },
            (response) => {
                let text = '';

                response.on('data', (chunk) => (text += chunk));
                response.on('end', () =>
                    done({
                        status: response.statusCode ?? 0,
                        headers: response.headers,
                        body: text,
                    }),
                );
            },
        );

        outgoing.on('error', failed);
        outgoing.end(body);
    });
}

beforeAll(async () => {
    laravel = createServer((req, res) => {
        let size = 0;

        req.on('data', (chunk: Buffer) => (size += chunk.byteLength));
        req.on('end', () => {
            seen.push({
                method: req.method ?? '',
                url: req.url ?? '',
                headers: req.headers,
                body: size,
            });

            if (req.url === '/redirect') {
                res.writeHead(302, { location: 'http://localhost/elsewhere' });
                res.end();

                return;
            }

            res.setHeader('set-cookie', [
                'session=new; path=/; httponly',
                'XSRF-TOKEN=u; expires=Fri, 27 Nov 2026 03:48:54 GMT; path=/',
            ]);
            res.setHeader('content-type', 'application/json');
            res.end('{"ok":true}');
        });
    });

    process.env.LARAVEL_URL = `http://127.0.0.1:${await listen(laravel)}`;

    const { default: backend } = await import('../middleware/backend');
    const app = createApp();

    app.use(backend);
    frontend = createServer(toNodeListener(app));
    frontendPort = await listen(frontend);
});

afterAll(() => {
    laravel.close();
    frontend.close();
});

describe('the proxy, in Nitro', () => {
    test('sets the forwarded headers itself, and drops whatever the browser sent', async () => {
        seen.length = 0;

        const answer = await send('/backend/api/me?page=2', {
            headers: {
                host: 'localhost:3765',
                'x-forwarded-for': '6.6.6.6',
                'x-forwarded-proto': 'https',
                'x-forwarded-host': 'evil.example',
                x_forwarded_for: '6.6.6.6',
                forwarded: 'for=6.6.6.6',
                'x-real-ip': '6.6.6.6',
                cookie: 'session=abc',
            },
        });

        expect(answer.status).toBe(200);
        expect(seen).toHaveLength(1);
        expect(seen[0].url).toBe('/api/me?page=2');
        expect(seen[0].headers).toMatchObject({
            'x-forwarded-for': '127.0.0.1',
            'x-forwarded-host': 'localhost:3765',
            'x-forwarded-proto': 'http',
            'x-forwarded-prefix': '/backend',
            cookie: 'session=abc',
        });
        expect(seen[0].headers.forwarded).toBeUndefined();
        expect(seen[0].headers['x-real-ip']).toBeUndefined();
        expect(seen[0].headers.x_forwarded_for).toBeUndefined();
    });

    test('passes every Set-Cookie back as it is, never cacheable, without the pages’ headers', async () => {
        const answer = await send('/backend/api/me');

        expect(answer.headers['set-cookie']).toEqual([
            'session=new; path=/; httponly',
            'XSRF-TOKEN=u; expires=Fri, 27 Nov 2026 03:48:54 GMT; path=/',
        ]);
        expect(answer.headers['cache-control']).toBe('no-store, private');
        expect(answer.headers['x-frame-options']).toBeUndefined();
        expect(answer.body).toBe('{"ok":true}');
    });

    test('passes a redirect back without following it', async () => {
        seen.length = 0;

        const answer = await send('/backend/redirect');

        expect(answer.status).toBe(302);
        expect(answer.headers.location).toBe('http://localhost/elsewhere');
        expect(seen.map((request) => request.url)).toEqual(['/redirect']);
    });

    test('refuses a body over 10 MiB as it streams in, chunked, without calling Laravel', async () => {
        seen.length = 0;

        const answer = await send('/backend/user/password', {
            method: 'PUT',
            headers: { 'transfer-encoding': 'chunked' },
            body: Buffer.alloc(10 * 1024 * 1024 + 1),
        });

        expect(answer.status).toBe(413);
        expect(seen).toEqual([]);
    });

    test('passes a body under the cap on whole', async () => {
        seen.length = 0;

        const answer = await send('/backend/login', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: Buffer.from('{"email":"taylor@example.com"}'),
        });

        expect(answer.status).toBe(200);
        expect(seen[0]).toMatchObject({ method: 'POST', body: 30 });
    });

    test("leaves the frontend's own paths to Nuxt, whatever the Host says", async () => {
        seen.length = 0;

        const page = await send('/login', {
            headers: { host: 'localhost/backend' },
        });
        const lookalike = await send('/backendish');

        expect(page.status).toBe(404);
        expect(lookalike.status).toBe(404);
        expect(seen).toEqual([]);
    });

    test("the passkey endpoints and the emails' images go to Laravel as they are", async () => {
        seen.length = 0;

        await send('/.well-known/passkey-endpoints');
        await send('/images/emails/logo.png');

        expect(seen.map((request) => request.url)).toEqual([
            '/.well-known/passkey-endpoints',
            '/images/emails/logo.png',
        ]);
    });
});
