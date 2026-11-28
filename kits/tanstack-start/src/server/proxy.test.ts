import { describe, expect, test } from 'vite-plus/test';
import { isProduction, readOptions, trustedProxiesWarning } from './config';
import {
    clientAddress,
    downstreamHeaders,
    forwardedFor,
    normalizeAddress,
    parseTrustedProxies,
    UnknownPeerError,
    upstreamHeaders,
} from './forwarding';
import {
    MAX_BODY_BYTES,
    laravelPath,
    laravelUrl,
    proxyToLaravel,
    type ProxyOptions,
} from './proxy';

/** A fetch that records what it was asked, and answers `answer`. */
function recorder(answer: () => Response = () => new Response('{}')) {
    const calls: { url: string; init: RequestInit }[] = [];

    const fetcher = (async (url: string, init: RequestInit) => {
        calls.push({ url, init });

        return answer();
    }) as typeof fetch;

    return { calls, fetcher };
}

function options(overrides: Partial<ProxyOptions> = {}): ProxyOptions {
    return {
        laravelUrl: 'http://127.0.0.1:8765',
        trustedProxies: parseTrustedProxies(''),
        prefix: '/backend',
        ...overrides,
    };
}

function sent(init: RequestInit): Headers {
    return init.headers as Headers;
}

describe('which paths go to Laravel', () => {
    test('/backend and what is under it, without the prefix', () => {
        expect(laravelPath('/backend')).toBe('/');
        expect(laravelPath('/backend/')).toBe('/');
        expect(laravelPath('/backend/api/me')).toBe('/api/me');
        expect(laravelPath('/backend/login/challenge')).toBe(
            '/login/challenge',
        );
    });

    test("the emails' images, as they are", () => {
        expect(laravelPath('/images/emails/logo.png')).toBe(
            '/images/emails/logo.png',
        );
        expect(laravelPath('/images/emails/')).toBeNull();
        expect(laravelPath('/images/other.png')).toBeNull();
    });

    test('the passkey endpoints, as they are', () => {
        expect(laravelPath('/.well-known/passkey-endpoints')).toBe(
            '/.well-known/passkey-endpoints',
        );
    });

    test("never the frontend's own pages", () => {
        expect(laravelPath('/')).toBeNull();
        expect(laravelPath('/login')).toBeNull();
        expect(laravelPath('/reset-password/token')).toBeNull();
        expect(laravelPath('/backendish')).toBeNull();
        expect(laravelPath('/.well-known/other')).toBeNull();
    });

    test("a path can't leave Laravel's host", () => {
        expect(laravelUrl('http://127.0.0.1:8765', '//evil.example/x')).toBe(
            'http://127.0.0.1:8765//evil.example/x',
        );
        expect(laravelUrl('http://127.0.0.1:8765/', '/api/me?a=1')).toBe(
            'http://127.0.0.1:8765/api/me?a=1',
        );
        expect(() =>
            laravelUrl('http://127.0.0.1:8765', '@evil.example/x'),
        ).toThrow(TypeError);
    });
});

describe('forwarded headers', () => {
    const request = {
        url: 'http://localhost:3765/backend/api/me',
        headers: new Headers({
            host: 'localhost:3765',
            'x-forwarded-for': '203.0.113.9',
            'x-forwarded-host': 'evil.example',
            'x-forwarded-proto': 'https',
        }),
        remoteAddress: '::ffff:192.0.2.10',
    };

    test('without a trusted proxy, nothing the browser sends counts', () => {
        expect(forwardedFor(request, options())).toEqual({
            'x-forwarded-for': '192.0.2.10',
            'x-forwarded-host': 'localhost:3765',
            'x-forwarded-proto': 'http',
            'x-forwarded-prefix': '/backend',
        });
    });

    test("a trusted proxy's headers count", () => {
        const behindNginx = {
            ...request,
            headers: new Headers({
                host: 'localhost:3765',
                'x-forwarded-for': '6.6.6.6, 203.0.113.9',
                'x-forwarded-host': 'example.com',
                'x-forwarded-proto': 'https',
            }),
            remoteAddress: '127.0.0.1',
        };

        expect(
            forwardedFor(
                behindNginx,
                options({ trustedProxies: parseTrustedProxies('127.0.0.1') }),
            ),
        ).toEqual({
            // The rightmost address the proxy didn't add itself: what the
            // browser sent (6.6.6.6) never counts.
            'x-forwarded-for': '203.0.113.9',
            'x-forwarded-host': 'example.com',
            'x-forwarded-proto': 'https',
            'x-forwarded-prefix': '/backend',
        });
    });

    test('a proxy outside the trusted list is the client', () => {
        expect(
            forwardedFor(
                request,
                options({ trustedProxies: parseTrustedProxies('10.0.0.0/8') }),
            )['x-forwarded-for'],
        ).toBe('192.0.2.10');
    });

    test("a trusted proxy's host and scheme are its rightmost values", () => {
        const headers = forwardedFor(
            {
                ...request,
                headers: new Headers({
                    host: 'localhost:3765',
                    'x-forwarded-host': 'evil.example, example.com',
                    'x-forwarded-proto': 'http, https',
                }),
                remoteAddress: '127.0.0.1',
            },
            options({ trustedProxies: parseTrustedProxies('127.0.0.1') }),
        );

        expect(headers['x-forwarded-host']).toBe('example.com');
        expect(headers['x-forwarded-proto']).toBe('https');
    });

    test('FRONTEND_URL pins the host and scheme, whatever the request says', () => {
        const headers = forwardedFor(
            {
                ...request,
                headers: new Headers({
                    host: 'evil.example',
                    'x-forwarded-host': 'evil.example',
                    'x-forwarded-proto': 'http',
                }),
                remoteAddress: '127.0.0.1',
            },
            options({
                trustedProxies: parseTrustedProxies('127.0.0.1'),
                frontendOrigin: new URL('https://example.com:8443'),
            }),
        );

        expect(headers['x-forwarded-host']).toBe('example.com:8443');
        expect(headers['x-forwarded-proto']).toBe('https');
    });

    test('an unknown peer is refused, never sent on without an address', () => {
        expect(() =>
            forwardedFor({ ...request, remoteAddress: undefined }, options()),
        ).toThrow(UnknownPeerError);
        expect(() =>
            forwardedFor({ ...request, remoteAddress: 'nonsense' }, options()),
        ).toThrow(UnknownPeerError);
    });

    test('the Host keeps its port', () => {
        expect(
            forwardedFor(
                {
                    ...request,
                    headers: new Headers({ host: 'localhost:3765' }),
                },
                options(),
            )['x-forwarded-host'],
        ).toBe('localhost:3765');
    });

    test('a proxy chain is walked from the right, past trusted hops', () => {
        const trusted = parseTrustedProxies('127.0.0.1,10.0.0.0/8,::1');

        expect(
            clientAddress('127.0.0.1', '1.1.1.1, 2.2.2.2, 10.1.2.3', trusted),
        ).toBe('2.2.2.2');
        expect(clientAddress('127.0.0.1', '10.0.0.1, 10.0.0.2', trusted)).toBe(
            '10.0.0.1',
        );
        expect(clientAddress('127.0.0.1', 'not-an-ip', trusted)).toBe(
            '127.0.0.1',
        );
        expect(clientAddress('127.0.0.1', null, trusted)).toBe('127.0.0.1');
    });

    test('an entry with a port is read as its address', () => {
        const trusted = parseTrustedProxies('10.0.0.0/8');

        expect(
            clientAddress('10.0.0.1', '1.2.3.4, 203.0.113.9:51234', trusted),
        ).toBe('203.0.113.9');
        expect(
            clientAddress('10.0.0.1', '1.2.3.4, [2001:db8::9]:51234', trusted),
        ).toBe('2001:db8::9');
    });

    test("the walk stops at an entry that isn't an address, never reading the client's own to its left", () => {
        const trusted = parseTrustedProxies('10.0.0.0/8,fd00::/8');

        expect(clientAddress('10.0.0.1', '1.2.3.4, unknown', trusted)).toBe(
            '10.0.0.1',
        );
        expect(
            clientAddress('10.0.0.1', '1.2.3.4, _hidden, 10.0.0.2', trusted),
        ).toBe('10.0.0.2');
        expect(clientAddress('fd00::1', '2001:db8::66, unknown', trusted)).toBe(
            'fd00::1',
        );
        expect(
            clientAddress('fd00::1', '2001:db8::66, [fd00::2]:443', trusted),
        ).toBe('2001:db8::66');
    });

    test('addresses are normalized', () => {
        expect(normalizeAddress('::ffff:127.0.0.1')).toBe('127.0.0.1');
        expect(normalizeAddress('[::1]')).toBe('::1');
        expect(normalizeAddress('fe80::1%eth0')).toBe('fe80::1');
        expect(normalizeAddress('203.0.113.9:51234')).toBe('203.0.113.9');
        expect(normalizeAddress('[2001:db8::1]:51234')).toBe('2001:db8::1');
        expect(normalizeAddress('2001:db8::1')).toBe('2001:db8::1');
        expect(normalizeAddress('unknown')).toBeNull();
        expect(normalizeAddress('example.com')).toBeNull();
        expect(normalizeAddress(undefined)).toBeNull();
    });

    test('a bad trusted proxy entry throws rather than trusting something else', () => {
        expect(() => parseTrustedProxies('localhost')).toThrow(TypeError);
        expect(() => parseTrustedProxies('10.0.0.0/33')).toThrow(TypeError);
        expect(() => parseTrustedProxies('10.0.0.0/8/1')).toThrow(TypeError);
        expect(
            parseTrustedProxies(' 127.0.0.1 , ::1 ,').check('::1', 'ipv6'),
        ).toBe(true);
    });
});

describe('headers going in', () => {
    test('every forwarded header the browser sent is dropped, and ours set', () => {
        const headers = upstreamHeaders(
            new Headers({
                accept: 'application/json',
                cookie: 'session=abc',
                host: 'localhost:3765',
                connection: 'keep-alive, x-secret-hop',
                'x-secret-hop': '1',
                'content-length': '12',
                'transfer-encoding': 'chunked',
                forwarded: 'for=6.6.6.6',
                'x-forwarded-for': '6.6.6.6',
                'x-forwarded-port': '443',
                'x-forwarded-server': 'evil',
                'x-real-ip': '6.6.6.6',
                X_Forwarded_For: '6.6.6.6',
                x_forwarded_host: 'evil.example',
                X_REAL_IP: '6.6.6.6',
                accept_language: 'xx',
            }),
            {
                'x-forwarded-for': '192.0.2.10',
                'x-forwarded-host': 'localhost:3765',
                'x-forwarded-proto': 'http',
                'x-forwarded-prefix': '/backend',
            },
        );

        expect(Object.fromEntries(headers)).toEqual({
            accept: 'application/json',
            cookie: 'session=abc',
            'x-forwarded-for': '192.0.2.10',
            'x-forwarded-host': 'localhost:3765',
            'x-forwarded-proto': 'http',
            'x-forwarded-prefix': '/backend',
        });
    });
});

describe('headers coming back', () => {
    test('every Set-Cookie is passed back as it is, and nothing is cacheable', () => {
        const upstream = new Headers({
            'content-type': 'application/json',
            'cache-control': 'max-age=3600, public',
            connection: 'close',
            host: '127.0.0.1:8765',
        });
        upstream.append('set-cookie', 'XSRF-TOKEN=a%3D; path=/; samesite=lax');
        upstream.append(
            'set-cookie',
            'session=b; expires=Thu, 26 Nov 2026 23:22:04 GMT; path=/; httponly; samesite=lax',
        );

        const headers = downstreamHeaders(upstream);

        expect(headers.getSetCookie()).toEqual([
            'XSRF-TOKEN=a%3D; path=/; samesite=lax',
            'session=b; expires=Thu, 26 Nov 2026 23:22:04 GMT; path=/; httponly; samesite=lax',
        ]);
        expect(headers.get('cache-control')).toBe('no-store, private');
        expect(headers.get('content-type')).toBe('application/json');
        expect(headers.has('connection')).toBe(false);
        expect(headers.has('host')).toBe(false);
    });

    test('a body fetch() decoded loses its encoding and length', () => {
        const headers = downstreamHeaders(
            new Headers({
                'content-encoding': 'gzip',
                'content-length': '10',
                'content-type': 'application/json',
            }),
        );

        expect(headers.has('content-encoding')).toBe(false);
        expect(headers.has('content-length')).toBe(false);
    });
});

describe('the proxy', () => {
    test('passes the method, path, query, body and headers on', async () => {
        const { calls, fetcher } = recorder();

        await proxyToLaravel(
            new Request('http://localhost:3765/backend/login?x=1', {
                method: 'POST',
                headers: {
                    'content-type': 'application/json',
                    'x-xsrf-token': 'token',
                    'x-forwarded-for': '6.6.6.6',
                },
                body: '{"email":"taylor@example.com"}',
            }),
            '192.0.2.10',
            options({ fetch: fetcher }),
        );

        expect(calls).toHaveLength(1);
        expect(calls[0].url).toBe('http://127.0.0.1:8765/login?x=1');
        expect(calls[0].init.method).toBe('POST');
        expect(calls[0].init.redirect).toBe('manual');
        expect(
            new TextDecoder().decode(calls[0].init.body as ArrayBuffer),
        ).toBe('{"email":"taylor@example.com"}');
        expect(sent(calls[0].init).get('x-xsrf-token')).toBe('token');
        expect(sent(calls[0].init).get('x-forwarded-for')).toBe('192.0.2.10');
        expect(sent(calls[0].init).get('x-forwarded-prefix')).toBe('/backend');
    });

    test('passes a redirect back without following it', async () => {
        const { fetcher } = recorder(
            () =>
                new Response(null, {
                    status: 302,
                    headers: {
                        location: 'http://localhost:3765/backend/login',
                    },
                }),
        );

        const response = await proxyToLaravel(
            new Request('http://localhost:3765/backend/dashboard'),
            '127.0.0.1',
            options({ fetch: fetcher }),
        );

        expect(response.status).toBe(302);
        expect(response.headers.get('location')).toBe(
            'http://localhost:3765/backend/login',
        );
    });

    test('passes the status, body and cookies back', async () => {
        const { fetcher } = recorder(() => {
            const headers = new Headers({ 'content-type': 'application/json' });
            headers.append('set-cookie', 'a=1; path=/');
            headers.append('set-cookie', 'b=2; path=/; httponly');

            return new Response('{"message":"Unauthenticated."}', {
                status: 401,
                headers,
            });
        });

        const response = await proxyToLaravel(
            new Request('http://localhost:3765/backend/api/me'),
            '127.0.0.1',
            options({ fetch: fetcher }),
        );

        expect(response.status).toBe(401);
        expect(await response.text()).toBe('{"message":"Unauthenticated."}');
        expect(response.headers.getSetCookie()).toEqual([
            'a=1; path=/',
            'b=2; path=/; httponly',
        ]);
        expect(response.headers.get('cache-control')).toBe('no-store, private');
    });

    test('refuses a body too large to hold, without calling Laravel', async () => {
        const { calls, fetcher } = recorder();

        const response = await proxyToLaravel(
            new Request('http://localhost:3765/backend/login', {
                method: 'POST',
                body: new Uint8Array(MAX_BODY_BYTES + 1),
            }),
            '127.0.0.1',
            options({ fetch: fetcher }),
        );

        expect(response.status).toBe(413);
        expect(calls).toHaveLength(0);
    });

    test('refuses a chunked body over the cap as it reads, without calling Laravel', async () => {
        const { calls, fetcher } = recorder();
        const chunk = new Uint8Array(16 * 1024);
        let pulled = 0;
        let cancelled = false;
        const total = MAX_BODY_BYTES * 4;

        const body = new ReadableStream<Uint8Array>({
            pull(controller) {
                if (pulled >= total) {
                    controller.close();

                    return;
                }

                pulled += chunk.byteLength;
                controller.enqueue(chunk);
            },
            cancel() {
                cancelled = true;
            },
        });

        const response = await proxyToLaravel(
            new Request('http://localhost:3765/backend/login', {
                method: 'POST',
                body,
                duplex: 'half',
            } as RequestInit),
            '127.0.0.1',
            options({ fetch: fetcher }),
        );

        expect(response.status).toBe(413);
        expect(cancelled).toBe(true);
        expect(pulled).toBeLessThan(total);
        expect(pulled).toBeLessThanOrEqual(
            MAX_BODY_BYTES + 2 * chunk.byteLength,
        );
        expect(calls).toHaveLength(0);
    });

    test('a body under the cap goes on whole, chunked or not', async () => {
        const { calls, fetcher } = recorder();
        const parts = ['{"a":', '1}'];

        await proxyToLaravel(
            new Request('http://localhost:3765/backend/login', {
                method: 'POST',
                body: new ReadableStream<Uint8Array>({
                    start(controller) {
                        for (const part of parts) {
                            controller.enqueue(new TextEncoder().encode(part));
                        }

                        controller.close();
                    },
                }),
                duplex: 'half',
            } as RequestInit),
            '127.0.0.1',
            options({ fetch: fetcher }),
        );

        expect(new TextDecoder().decode(calls[0].init.body as Uint8Array)).toBe(
            '{"a":1}',
        );
    });

    test("answers a 413 when the host server's own cap stops the body", async () => {
        const { calls, fetcher } = recorder();
        const body = new ReadableStream<Uint8Array>({
            pull(controller) {
                controller.error(
                    Object.assign(new Error('Too large'), { status: 413 }),
                );
            },
        });

        const response = await proxyToLaravel(
            new Request('http://localhost:3765/backend/login', {
                method: 'POST',
                body,
                duplex: 'half',
            } as RequestInit),
            '127.0.0.1',
            options({ fetch: fetcher }),
        );

        expect(response.status).toBe(413);
        expect(calls).toHaveLength(0);
    });

    test('takes a body of a passkey registration with attestation certificates', async () => {
        const { calls, fetcher } = recorder();
        const body = new Uint8Array(64 * 1024);

        const response = await proxyToLaravel(
            new Request('http://localhost:3765/backend/user/passkeys', {
                method: 'POST',
                body,
            }),
            '127.0.0.1',
            options({ fetch: fetcher }),
        );

        expect(response.status).toBe(200);
        expect((calls[0].init.body as Uint8Array).byteLength).toBe(
            body.byteLength,
        );
    });

    test('answers a 408 when the body stalls, within the deadline, without calling Laravel', async () => {
        const { calls, fetcher } = recorder();
        let cancelled = false;

        const body = new ReadableStream<Uint8Array>({
            start(controller) {
                // A few bytes, then nothing more, ever.
                controller.enqueue(new TextEncoder().encode('{"a":'));
            },
            cancel() {
                cancelled = true;
            },
        });

        const started = Date.now();
        const response = await proxyToLaravel(
            new Request('http://localhost:3765/backend/login', {
                method: 'POST',
                headers: { 'content-length': '100' },
                body,
                duplex: 'half',
            } as RequestInit),
            '127.0.0.1',
            options({ fetch: fetcher, bodyTimeout: 50 }),
        );

        expect(response.status).toBe(408);
        expect(response.headers.get('connection')).toBe('close');
        expect(Date.now() - started).toBeLessThan(1000);
        expect(cancelled).toBe(true);
        expect(calls).toHaveLength(0);
    });

    test('answers a 504 when Laravel takes too long to answer, and stops waiting', async () => {
        let signal: AbortSignal | undefined;

        const response = await proxyToLaravel(
            new Request('http://localhost:3765/backend/api/me'),
            '127.0.0.1',
            options({
                upstreamTimeout: 50,
                fetch: ((_url: string, init: RequestInit) =>
                    new Promise((_resolve, reject) => {
                        signal = init.signal ?? undefined;
                        signal?.addEventListener('abort', () =>
                            reject(signal?.reason),
                        );
                    })) as typeof fetch,
            }),
        );

        expect(response.status).toBe(504);
        expect(signal?.aborted).toBe(true);
    });

    test("the deadline only covers Laravel's answer starting, not its body streaming back", async () => {
        let signal: AbortSignal | null | undefined;

        const response = await proxyToLaravel(
            new Request('http://localhost:3765/backend/api/me'),
            '127.0.0.1',
            options({
                upstreamTimeout: 20,
                fetch: (async (_url: string, init: RequestInit) => {
                    signal = init.signal;

                    return new Response('{}');
                }) as typeof fetch,
            }),
        );

        await new Promise((done) => setTimeout(done, 60));

        expect(response.status).toBe(200);
        expect(signal?.aborted).toBe(false);
    });

    test('refuses a request from an unknown peer with a 500', async () => {
        const { calls, fetcher } = recorder();

        const response = await proxyToLaravel(
            new Request('http://localhost:3765/backend/api/me'),
            undefined,
            options({ fetch: fetcher }),
        );

        expect(response.status).toBe(500);
        expect(calls).toHaveLength(0);
    });

    test('HEAD, 204 and 304 answers go back without a body', async () => {
        for (const [method, status] of [
            ['HEAD', 200],
            ['GET', 204],
            ['GET', 304],
        ] as const) {
            const { fetcher } = recorder(
                () =>
                    new Response(status === 200 ? '{"x":1}' : null, {
                        status,
                    }),
            );

            const response = await proxyToLaravel(
                new Request('http://localhost:3765/backend/api/me', { method }),
                '127.0.0.1',
                options({ fetch: fetcher }),
            );

            expect(response.status).toBe(status);
            expect(response.body).toBeNull();
        }
    });

    test('answers a 502 when Laravel is unreachable', async () => {
        const response = await proxyToLaravel(
            new Request('http://localhost:3765/backend/api/me'),
            '127.0.0.1',
            options({
                fetch: (async () => {
                    throw new TypeError('fetch failed');
                }) as typeof fetch,
            }),
        );

        expect(response.status).toBe(502);
    });

    test("refuses a path that isn't Laravel's", async () => {
        await expect(
            proxyToLaravel(
                new Request('http://localhost:3765/login'),
                '127.0.0.1',
                options(),
            ),
        ).rejects.toThrow(TypeError);
    });
});

describe('settings', () => {
    test('production needs LARAVEL_URL and FRONTEND_URL', () => {
        expect(() => readOptions({ NODE_ENV: 'production' })).toThrow(
            /LARAVEL_URL/,
        );
        expect(() =>
            readOptions({
                NODE_ENV: 'production',
                LARAVEL_URL: 'http://127.0.0.1:8000',
            }),
        ).toThrow(/FRONTEND_URL/);
        expect(
            readOptions({
                NODE_ENV: 'production',
                LARAVEL_URL: 'http://127.0.0.1:8000',
                FRONTEND_URL: 'https://example.com/app',
            }).frontendOrigin?.href,
        ).toBe('https://example.com/');
    });

    test('so does any NODE_ENV but development and test, unset included', () => {
        for (const NODE_ENV of [undefined, '', 'staging', 'prod']) {
            expect(() => readOptions({ NODE_ENV }), NODE_ENV).toThrow(
                /LARAVEL_URL/,
            );
            expect(
                () =>
                    readOptions({
                        NODE_ENV,
                        LARAVEL_URL: 'http://127.0.0.1:8000',
                    }),
                NODE_ENV,
            ).toThrow(/FRONTEND_URL/);
        }
    });

    test('a built server needs them whatever NODE_ENV says', () => {
        for (const NODE_ENV of ['development', 'test', undefined]) {
            expect(isProduction({ NODE_ENV }, true), NODE_ENV).toBe(true);
            expect(() => readOptions({ NODE_ENV }, true), NODE_ENV).toThrow(
                /LARAVEL_URL/,
            );
        }

        expect(isProduction({ NODE_ENV: 'development' }, false)).toBe(false);
    });

    test('in development and tests they have defaults', () => {
        for (const NODE_ENV of ['development', 'test']) {
            const settings = readOptions({ NODE_ENV });

            expect(settings.laravelUrl).toBe('http://127.0.0.1:8000');
            expect(settings.frontendOrigin).toBeUndefined();
        }
    });

    test('FRONTEND_URL must be an http or https URL', () => {
        expect(() =>
            readOptions({
                NODE_ENV: 'development',
                FRONTEND_URL: 'ftp://example.com',
            }),
        ).toThrow(TypeError);
    });

    test('warns when no proxy is trusted, since every visitor would share one address', () => {
        const env = { NODE_ENV: 'development' };

        expect(trustedProxiesWarning(readOptions(env))).toMatch(
            /FRONTEND_TRUSTED_PROXIES is empty.*rate limits/,
        );
        expect(
            trustedProxiesWarning(
                readOptions({ ...env, FRONTEND_TRUSTED_PROXIES: '127.0.0.1' }),
            ),
        ).toBeUndefined();
    });
});
