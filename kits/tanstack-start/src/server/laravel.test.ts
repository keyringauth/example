import {
    afterEach,
    beforeEach,
    describe,
    expect,
    test,
    vi,
} from 'vite-plus/test';

const responseHeaders: [string, string][] = [];
let incoming: Request & { ip?: string };

vi.mock('@tanstack/react-start/server', () => ({
    getRequest: () => incoming,
    appendResponseHeader: (name: string, value: string) =>
        responseHeaders.push([name, value]),
    setResponseHeader: (name: string, value: string) =>
        responseHeaders.push([name, value]),
}));

const { serverGet } = await import('./laravel');

describe('reading from Laravel while rendering on the server', () => {
    beforeEach(() => {
        responseHeaders.length = 0;
        incoming = Object.assign(
            new Request('http://localhost:3765/dashboard', {
                headers: {
                    host: 'localhost:3765',
                    cookie: 'session=abc; XSRF-TOKEN=t',
                    'user-agent': 'Browser/1.0',
                    'accept-language': 'en-GB',
                    'x-forwarded-for': '6.6.6.6',
                    referer: 'https://elsewhere.example/',
                },
            }),
            { ip: '192.0.2.10' },
        );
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

        const answer = await serverGet('/api/me');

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
        expect(sent.get('x-forwarded-prefix')).toBe('/backend');
        expect(sent.has('referer')).toBe(false);

        expect(responseHeaders).toEqual([
            ['set-cookie', 'session=new; path=/; httponly'],
            ['set-cookie', 'XSRF-TOKEN=u; path=/'],
            ['cache-control', 'no-store, private'],
        ]);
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

        await serverGet('/api/me');
        await serverGet('/dashboard');

        const cookie = (call: number) =>
            (
                (
                    fetcher.mock.calls[call] as unknown as [string, RequestInit]
                )[1].headers as Headers
            ).get('cookie');

        expect(cookie(0)).toBe('session=abc; XSRF-TOKEN=t');
        expect(cookie(1)).toBe('session=new; remembered_session=r2');

        // Another request, even the same browser's, starts from its own.
        incoming = Object.assign(
            new Request('http://localhost:3765/dashboard', {
                headers: { host: 'localhost:3765', cookie: 'session=abc' },
            }),
            { ip: '192.0.2.10' },
        );
        await serverGet('/api/me');

        expect(cookie(2)).toBe('session=abc');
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

        expect(await serverGet('/dashboard')).toEqual({
            ok: false,
            status: 401,
            data: { message: 'Unauthenticated.' },
        });
    });
});
