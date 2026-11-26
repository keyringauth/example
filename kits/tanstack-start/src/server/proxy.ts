import {
    downstreamHeaders,
    forwardedFor,
    UnknownPeerError,
    upstreamHeaders,
    type ForwardingOptions,
} from './forwarding';

export interface ProxyOptions extends ForwardingOptions {
    /** Laravel's own address, such as http://127.0.0.1:8000. */
    laravelUrl: string;
    /** fetch(), replaceable in tests. */
    fetch?: typeof fetch;
}

/** Where Laravel lives on this origin. */
export const BACKEND_PREFIX = '/backend';

/**
 * The largest request body passed on, since it's held in memory first.
 * Keyring's forms send a few hundred bytes.
 */
export const MAX_BODY_BYTES = 10 * 1024 * 1024;

/**
 * Password managers look this up at the origin's root, so it goes to
 * Laravel as it is: Laravel answers with the frontend's security page.
 */
const PASSKEY_ENDPOINTS = '/.well-known/passkey-endpoints';

/**
 * The logo and icons in Keyring's emails, which start at the link root:
 * this frontend's origin. They're Laravel's (public/images/emails).
 */
const EMAIL_IMAGES = '/images/emails/';

/**
 * The path on Laravel for a path on this origin, or null when the path is
 * the frontend's own. Only /backend and what's under it, the passkey
 * endpoints and the emails' images go to Laravel: never the frontend's
 * pages, which Laravel would answer with a 404 in headless mode.
 */
export function laravelPath(pathname: string): string | null {
    if (pathname === PASSKEY_ENDPOINTS) {
        return pathname;
    }

    if (
        pathname.startsWith(EMAIL_IMAGES) &&
        pathname.length > EMAIL_IMAGES.length
    ) {
        return pathname;
    }

    if (pathname === BACKEND_PREFIX) {
        return '/';
    }

    if (pathname.startsWith(`${BACKEND_PREFIX}/`)) {
        return pathname.slice(BACKEND_PREFIX.length);
    }

    return null;
}

/**
 * A URL on Laravel, for a path and query. Joined as text, never resolved,
 * so a path such as "//elsewhere.example" stays on Laravel's host.
 */
export function laravelUrl(base: string, pathAndQuery: string): string {
    const root = base.replace(/\/+$/, '');
    const target = new URL(`${root}${pathAndQuery}`);

    if (target.origin !== new URL(root).origin) {
        throw new TypeError(`[${pathAndQuery}] doesn't stay on Laravel.`);
    }

    return target.href;
}

/**
 * Pass a request on to Laravel and its answer back, as it is: the method,
 * body and the browser's headers going in, the status, headers and every
 * Set-Cookie coming back. Redirects are passed back for the browser to
 * follow, never followed here, and nothing is cached.
 */
export async function proxyToLaravel(
    request: Request,
    remoteAddress: string | undefined,
    options: ProxyOptions,
): Promise<Response> {
    const url = new URL(request.url);
    const path = laravelPath(url.pathname);

    if (path === null) {
        throw new TypeError(`[${url.pathname}] isn't Laravel's.`);
    }

    let forwarded: Record<string, string>;

    try {
        forwarded = forwardedFor(
            { url: request.url, headers: request.headers, remoteAddress },
            options,
        );
    } catch (error) {
        if (error instanceof UnknownPeerError) {
            console.error('[backend proxy]', error.message);

            return json(500, 'Server Error');
        }

        throw error;
    }

    const headers = upstreamHeaders(request.headers, forwarded);
    const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
    const body = hasBody ? await readBody(request) : undefined;

    if (body === null) {
        return json(413, 'The request is too large.');
    }

    let upstream: Response;

    try {
        upstream = await (options.fetch ?? fetch)(
            laravelUrl(options.laravelUrl, path + url.search),
            {
                method: request.method,
                headers,
                body,
                redirect: 'manual',
                cache: 'no-store',
                signal: request.signal,
            },
        );
    } catch (error) {
        if (request.signal.aborted) {
            throw error;
        }

        console.error('[backend proxy]', error);

        return json(502, 'The backend is unreachable.');
    }

    return new Response(
        request.method === 'HEAD' ||
            upstream.status === 204 ||
            upstream.status === 304
            ? null
            : upstream.body,
        {
            status: upstream.status,
            statusText: upstream.statusText,
            headers: downstreamHeaders(upstream.headers),
        },
    );
}

/**
 * The body, buffered rather than streamed, since PHP's built-in server
 * (php artisan serve) can't read a chunked request body. Null, with the
 * rest of the stream cancelled unread, once it's larger than
 * MAX_BODY_BYTES, whatever Content-Length said (a chunked body has none).
 */
export async function readBody(
    request: Request,
    limit: number = MAX_BODY_BYTES,
): Promise<Uint8Array<ArrayBuffer> | null> {
    const declared = Number(request.headers.get('content-length') ?? 0);

    if (declared > limit) {
        await request.body?.cancel().catch(() => {});

        return null;
    }

    if (request.body === null) {
        return new Uint8Array(0);
    }

    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;

    for (;;) {
        let chunk: ReadableStreamReadResult<Uint8Array>;

        try {
            chunk = await reader.read();
        } catch (error) {
            // The host server's own cap (srvx's maxRequestBodySize in
            // server.mjs) stops the stream with a 413 error of its own.
            if (tooLarge(error)) {
                return null;
            }

            throw error;
        }

        const { done, value } = chunk;

        if (done) {
            break;
        }

        size += value.byteLength;

        if (size > limit) {
            await reader.cancel().catch(() => {});

            return null;
        }

        chunks.push(value);
    }

    const body = new Uint8Array(size);
    let offset = 0;

    for (const chunk of chunks) {
        body.set(chunk, offset);
        offset += chunk.byteLength;
    }

    return body;
}

function tooLarge(error: unknown): boolean {
    return (
        typeof error === 'object' &&
        error !== null &&
        'status' in error &&
        error.status === 413
    );
}

function json(status: number, message: string): Response {
    return new Response(JSON.stringify({ message }), {
        status,
        headers: {
            'content-type': 'application/json',
            'cache-control': 'no-store, private',
        },
    });
}
