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
        vi.restoreAllMocks();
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

    // The page's next read sends what the first was given, as the browser
    // would: a "remember me" cookie Keyring replaced is never sent again.
    test('sends the cookies an earlier read for this page was given', async () => {
        const fetcher = vi.fn(async () => {
            const headers = new Headers();
            headers.append('set-cookie', 'session=new; path=/; httponly');
            headers.append('set-cookie', 'remembered_session=r2; path=/');
            headers.append(
                'set-cookie',
                'XSRF-TOKEN=deleted; Max-Age=0; path=/',
            );

            return new Response('{}', { headers });
        });
        vi.stubGlobal('fetch', fetcher);

        await serverGet(event, '/api/me');
        await serverGet(event, '/dashboard');

        const cookie = (call: number) =>
            (
                (
                    fetcher.mock.calls[call] as unknown as [string, RequestInit]
                )[1].headers as Headers
            ).get('cookie');

        expect(cookie(0)).toBe('session=abc; XSRF-TOKEN=t');
        expect(cookie(1)).toBe('session=new; remembered_session=r2');

        // Another request, even the same browser's, starts from its own.
        await serverGet(
            browserRequest('/dashboard', { cookie: 'session=abc' }),
            '/api/me',
        );

        expect(cookie(2)).toBe('session=abc');
    });

    test('gives up on a read Laravel takes too long with, as a 504', async () => {
        let signal: AbortSignal | null | undefined;
        const timeout = vi.spyOn(AbortSignal, 'timeout');

        // The real deadline is 10 seconds; this one passes at once.
        timeout.mockImplementation(() =>
            AbortSignal.abort(new DOMException('Timed out', 'TimeoutError')),
        );
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.stubGlobal(
            'fetch',
            vi.fn(
                (_url: string, init: RequestInit) =>
                    new Promise((_resolve, reject) => {
                        signal = init.signal;

                        if (signal?.aborted) {
                            reject(signal.reason);
                        }

                        signal?.addEventListener('abort', () =>
                            reject(signal?.reason),
                        );
                    }),
            ),
        );

        expect(await serverGet(event, '/api/me')).toEqual({
            ok: false,
            status: 504,
            data: { message: 'The backend took too long to answer.' },
        });
        expect(timeout).toHaveBeenCalledWith(10_000);
        expect(signal?.aborted).toBe(true);
    });

    test("a timeout while reading the answer's body is a 504 too, not an empty page", async () => {
        const controller = new AbortController();

        vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal);
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.stubGlobal(
            'fetch',
            vi.fn(async (_url: string, init: RequestInit) => {
                const body = new ReadableStream<Uint8Array>({
                    start(stream) {
                        stream.enqueue(new TextEncoder().encode('{"a":'));
                        init.signal?.addEventListener('abort', () =>
                            stream.error(init.signal?.reason),
                        );
                        controller.abort(
                            new DOMException('Timed out', 'TimeoutError'),
                        );
                    },
                });

                return new Response(body);
            }),
        );

        expect((await serverGet(event, '/api/me')).status).toBe(504);
    });

    test('a read the browser gave up on throws, rather than answering', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(
                (_url: string, init: RequestInit) =>
                    new Promise((_resolve, reject) => {
                        init.signal?.addEventListener('abort', () =>
                            reject(init.signal?.reason),
                        );
                        // The browser goes away before the page is sent.
                        event.node.res.emit('close');
                    }),
            ),
        );

        await expect(serverGet(event, '/api/me')).rejects.toThrow();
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
