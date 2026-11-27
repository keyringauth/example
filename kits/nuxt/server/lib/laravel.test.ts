import { createEvent, type H3Event } from 'h3';
import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    test,
    vi,
} from 'vite-plus/test';
import { serverGet } from './laravel';

/** A request as h3 hands it over, from a browser at `ip`. */
function browserRequest(
    url: string,
    headers: Record<string, string>,
    ip = '192.0.2.10',
): H3Event {
    const socket = new Socket();

    Object.defineProperty(socket, 'remoteAddress', { value: ip });

    const req = new IncomingMessage(socket);
    req.url = url;
    req.method = 'GET';
    req.headers = headers;

    return createEvent(req, new ServerResponse(req));
}

describe('reading from Laravel while rendering on the server', () => {
    let event: H3Event;

    beforeEach(() => {
        event = browserRequest('/dashboard', {
            host: 'localhost:3765',
            cookie: 'session=abc; XSRF-TOKEN=t',
            'user-agent': 'Browser/1.0',
            'accept-language': 'en-GB',
            'x-forwarded-for': '6.6.6.6',
            'x-forwarded-proto': 'https',
            referer: 'https://elsewhere.example/',
        });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    test("passes the browser's cookies, browser and language on, and Laravel's cookies back", async () => {
        const fetcher = vi.fn(async () => {
            const headers = new Headers({ 'content-type': 'application/json' });
            headers.append('set-cookie', 'session=new; path=/; httponly');
            headers.append('set-cookie', 'XSRF-TOKEN=u; path=/');

            return new Response('{"auth":{"user":null}}', { headers });
        });
        vi.stubGlobal('fetch', fetcher);

        const answer = await serverGet(event, '/api/me');

        expect(answer).toEqual({
            ok: true,
            status: 200,
            data: { auth: { user: null } },
        });

        const [url, init] = fetcher.mock.calls[0] as unknown as [
            string,
            RequestInit,
        ];
        const sent = init.headers as Headers;

        expect(url).toBe('http://127.0.0.1:8000/api/me');
        expect(init.redirect).toBe('manual');
        expect(sent.get('cookie')).toBe('session=abc; XSRF-TOKEN=t');
        expect(sent.get('user-agent')).toBe('Browser/1.0');
        expect(sent.get('accept-language')).toBe('en-GB');
        expect(sent.get('accept')).toBe('application/json');
        expect(sent.get('x-forwarded-for')).toBe('192.0.2.10');
        expect(sent.get('x-forwarded-host')).toBe('localhost:3765');
        // The browser's own X-Forwarded-Proto never counts.
        expect(sent.get('x-forwarded-proto')).toBe('http');
        expect(sent.get('x-forwarded-prefix')).toBe('/backend');
        expect(sent.has('referer')).toBe(false);

        expect(event.node.res.getHeader('set-cookie')).toEqual([
            'session=new; path=/; httponly',
            'XSRF-TOKEN=u; path=/',
        ]);
        expect(event.node.res.getHeader('cache-control')).toBe(
            'no-store, private',
        );
    });

    test('an error answer comes back with its status', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(
                async () =>
                    new Response('{"message":"Unauthenticated."}', {
                        status: 401,
                    }),
            ),
        );

        expect(await serverGet(event, '/dashboard')).toEqual({
            ok: false,
            status: 401,
            data: { message: 'Unauthenticated.' },
        });
    });
});
