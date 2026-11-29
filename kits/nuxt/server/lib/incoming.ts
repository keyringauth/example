import type { IncomingMessage, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import type { TLSSocket } from 'node:tls';
import type { H3Event } from 'h3';

/**
 * The request this server received, as a fetch Request, built from the
 * Node request itself rather than h3's helpers: getRequestURL() and
 * getRequestProtocol() believe a browser's `X-Forwarded-Proto: https` by
 * default, and only FRONTEND_TRUSTED_PROXIES decides which forwarded
 * headers count (forwarding.ts). The scheme is the socket's, and the path
 * and query are the request line's.
 *
 * The Host header only goes into the URL when it's a plain host and port,
 * so whatever a client puts there can't change the path the proxy reads.
 * forwardedFor() reads the Host header itself.
 */
export function incomingRequest(event: H3Event): Request {
    const { req } = event.node;
    const hasBody = req.method !== 'GET' && req.method !== 'HEAD';

    return new Request(incomingUrl(event), {
        method: req.method,
        headers: incomingHeaders(event),
        body: hasBody ? (Readable.toWeb(req) as ReadableStream) : undefined,
        signal: requestSignal(event),
        // A streamed body, read as it comes.
        ...(hasBody ? { duplex: 'half' } : {}),
    } as RequestInit);
}

/** The request's URL, as incomingRequest() has it. */
export function incomingUrl(event: H3Event): URL {
    const { req } = event.node;
    const secure = Boolean((req.socket as TLSSocket | undefined)?.encrypted);
    const host = req.headers.host ?? '';
    const base = `${secure ? 'https' : 'http'}://${
        /^[a-z\d.-]+(?::\d+)?$|^\[[a-f\d:.]+\](?::\d+)?$/i.test(host)
            ? host
            : 'localhost'
    }`;

    return new URL(pathOf(req), base);
}

/** The request's headers, as the browser sent them. */
export function incomingHeaders(event: H3Event): Headers {
    const headers = new Headers();

    for (const [name, value] of Object.entries(event.node.req.headers)) {
        if (Array.isArray(value)) {
            for (const item of value) {
                headers.append(name, item);
            }
        } else if (value !== undefined) {
            headers.set(name, value);
        }
    }

    return headers;
}

/**
 * Whoever opened the connection: the socket's peer, never a header. Behind
 * a proxy that's the proxy, which FRONTEND_TRUSTED_PROXIES says to believe.
 *
 * Under `nuxt dev`, Nitro runs the server in a worker, behind a proxy of
 * its own on a local socket that has no address, and that proxy only says
 * who the browser is when the browser hasn't said so itself. So there it's
 * loopback: the dev server listens on localhost only (nuxt.config.ts).
 * The production server (`npm start`) always reads the socket.
 */
export function remoteAddress(event: H3Event): string | undefined {
    const address = event.node.req.socket?.remoteAddress;

    return address === undefined && import.meta.dev ? '127.0.0.1' : address;
}

/** The request's path, without its query, as incomingRequest() reads it. */
export function requestPath(event: H3Event): string {
    return new URL(pathOf(event.node.req), 'http://localhost').pathname;
}

/** The request line's path and query, always as a path on this origin. */
function pathOf(req: IncomingMessage): string {
    let target = req.url ?? '/';

    // An absolute URL as the target (the form proxies are sent) counts by
    // its path only, which can start with "//" too, as in
    // http://a//elsewhere/backend/x.
    if (!target.startsWith('/')) {
        try {
            const absolute = new URL(target);

            target = absolute.pathname + absolute.search;
        } catch {
            return '/';
        }
    }

    // "//elsewhere" would otherwise be read as a host, and so would
    // "/\elsewhere": a URL parser reads a backslash as a slash.
    return target.replace(/^[/\\]{2,}/, '/');
}

/**
 * Aborted once the browser goes away before the answer is sent, so a call
 * to Laravel for it stops too. One for the request, however many ask.
 */
export function requestSignal(event: H3Event): AbortSignal {
    const context = event.context as { closedSignal?: AbortSignal };

    return (context.closedSignal ??= closedSignal(
        event.node.req,
        event.node.res,
    ));
}

function closedSignal(req: IncomingMessage, res: ServerResponse): AbortSignal {
    const controller = new AbortController();

    res.once('close', () => {
        if (!res.writableFinished) {
            controller.abort();
        }
    });
    req.once('error', () => controller.abort());

    return controller.signal;
}
