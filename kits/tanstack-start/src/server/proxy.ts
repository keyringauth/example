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
    /** BODY_TIMEOUT_MS, replaceable in tests. */
    bodyTimeout?: number;
    /** UPSTREAM_TIMEOUT_MS, replaceable in tests. */
    upstreamTimeout?: number;
}

/** Where Laravel lives on this origin. */
export const BACKEND_PREFIX = '/backend';

/**
 * The largest request body passed on, since it's held in memory first.
 * Keyring's forms send a few hundred bytes. The largest it sends is a new
 * passkey or security key's registration when Keyring asks for
 * attestation: the authenticator's certificate chain, base64url-encoded
 * in JSON, which can reach a few tens of KiB (TPM attestations are the
 * biggest). 256 KiB leaves room for several times that.
 */
export const MAX_BODY_BYTES = 256 * 1024;

/**
 * How long a request's body may take to arrive, from when the proxy starts
 * reading it: a slower one is answered with a 408, so a client trickling a
 * body in can't hold its buffer (and a connection) open.
 */
export const BODY_TIMEOUT_MS = 15_000;

/**
 * How long Laravel may take to start answering a request passed on, before
 * the browser gets a 504. Longer than a server-side read's timeout
 * (server/laravel.ts), since writes do more: hashing passwords, verifying
 * passkeys, sending mail when the queue is sync. PHP's own
 * max_execution_time defaults to 30 seconds too.
 */
export const UPSTREAM_TIMEOUT_MS = 30_000;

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
    const body = hasBody
        ? await readBody(request, MAX_BODY_BYTES, options.bodyTimeout)
        : undefined;

    if (body instanceof BodyRefused) {
        // Whatever's left of the body is never read, so the connection
        // isn't kept for another request.
        return json(body.status, body.message, { connection: 'close' });
    }

    // Only until Laravel's answer starts: its body then streams back for
    // as long as the browser takes to read it.
    const deadline = new AbortController();
    const timer = setTimeout(
        () => deadline.abort(),
        options.upstreamTimeout ?? UPSTREAM_TIMEOUT_MS,
    );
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
                signal: AbortSignal.any([request.signal, deadline.signal]),
            },
        );
    } catch (error) {
        if (request.signal.aborted) {
            throw error;
        }

        if (deadline.signal.aborted) {
            console.error(
                '[backend proxy]',
                `Laravel didn't answer ${request.method} ${path} in time.`,
            );

            return json(504, 'The backend took too long to answer.');
        }

        console.error('[backend proxy]', error);

        return json(502, 'The backend is unreachable.');
    } finally {
        clearTimeout(timer);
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

/** Why readBody() gave up on a body, as the status to answer with. */
export class BodyRefused {
    readonly status: 408 | 413;
    readonly message: string;

    constructor(status: 408 | 413, message: string) {
        this.status = status;
        this.message = message;
    }
}

const TOO_LARGE = new BodyRefused(413, 'The request is too large.');
const TOO_SLOW = new BodyRefused(408, 'The request took too long to send.');

/**
 * The body, buffered rather than streamed, since PHP's built-in server
 * (php artisan serve) can't read a chunked request body. Refused, with the
 * rest of the stream cancelled unread, once it's larger than `limit`,
 * whatever Content-Length said (a chunked body has none), or once it has
 * taken longer than `timeout` to arrive.
 *
 * Read into one buffer, Content-Length's size when there is one, rather
 * than kept as chunks and copied into one at the end.
 */
export async function readBody(
    request: Request,
    limit: number = MAX_BODY_BYTES,
    timeout: number = BODY_TIMEOUT_MS,
): Promise<Uint8Array<ArrayBuffer> | BodyRefused> {
    const declared = Number(request.headers.get('content-length') ?? 0);

    if (declared > limit) {
        await request.body?.cancel().catch(() => {});

        return TOO_LARGE;
    }

    if (request.body === null) {
        return new Uint8Array(0);
    }

    const reader = request.body.getReader();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<'late'>((resolve) => {
        timer = setTimeout(() => resolve('late'), timeout);
    });
    let body = new Uint8Array(
        Number.isSafeInteger(declared) && declared > 0 ? declared : 0,
    );
    let size = 0;

    try {
        for (;;) {
            let chunk: ReadableStreamReadResult<Uint8Array> | 'late';

            try {
                chunk = await Promise.race([reader.read(), late]);
            } catch (error) {
                // The host server's own cap (srvx's maxRequestBodySize in
                // server.mjs) stops the stream with a 413 error of its own.
                if (tooLarge(error)) {
                    return TOO_LARGE;
                }

                throw error;
            }

            if (chunk === 'late') {
                // Not awaited: a stalled stream may never settle.
                reader.cancel().catch(() => {});

                return TOO_SLOW;
            }

            const { done, value } = chunk;

            if (done) {
                break;
            }

            if (size + value.byteLength > limit) {
                await reader.cancel().catch(() => {});

                return TOO_LARGE;
            }

            if (size + value.byteLength > body.byteLength) {
                // Chunked, or more than Content-Length said: grow by
                // doubling, up to the limit.
                const grown = new Uint8Array(
                    Math.min(
                        limit,
                        Math.max(size + value.byteLength, body.byteLength * 2),
                    ),
                );

                grown.set(body.subarray(0, size));
                body = grown;
            }

            body.set(value, size);
            size += value.byteLength;
        }
    } finally {
        clearTimeout(timer);
    }

    return size === body.byteLength ? body : body.subarray(0, size);
}

function tooLarge(error: unknown): boolean {
    return (
        typeof error === 'object' &&
        error !== null &&
        'status' in error &&
        error.status === 413
    );
}

function json(
    status: number,
    message: string,
    headers: Record<string, string> = {},
): Response {
    return new Response(JSON.stringify({ message }), {
        status,
        headers: {
            'content-type': 'application/json',
            'cache-control': 'no-store, private',
            ...headers,
        },
    });
}
