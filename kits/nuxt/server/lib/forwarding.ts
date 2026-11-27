import { BlockList, isIP } from 'node:net';

/**
 * What the frontend's server tells Laravel about the browser's request, on
 * one origin: the proxy under /backend, and the calls route loaders make
 * while rendering a page. Laravel trusts these four headers from loopback
 * (TRUSTED_PROXIES), and nothing else the request carries.
 */
export interface ForwardingOptions {
    /**
     * Addresses (and CIDR ranges) of proxies in front of this server, such
     * as nginx or Caddy, whose X-Forwarded-For, X-Forwarded-Proto and
     * X-Forwarded-Host are believed. Empty by default: the browser talks to
     * this server directly, so every forwarded header it sends is ignored.
     */
    trustedProxies: BlockList;
    /** Where Laravel is mounted on this origin, sent as X-Forwarded-Prefix. */
    prefix: string;
    /**
     * This frontend's own origin, such as https://example.com, when it's
     * configured (FRONTEND_URL). Then X-Forwarded-Host and -Proto always
     * come from it, so whatever Host a request arrives with never reaches
     * Laravel.
     */
    frontendOrigin?: URL;
}

/** The request as this server received it. */
export interface IncomingRequest {
    url: string;
    headers: Headers;
    /** The address of whoever opened the connection, from the socket. */
    remoteAddress: string | undefined;
}

/**
 * Thrown when the socket's address is unknown, so the browser's address
 * can't be told to Laravel. Refused rather than sent on without one, which
 * Laravel would take as this server's own (loopback) address.
 */
export class UnknownPeerError extends Error {
    constructor() {
        super("The request's remote address is unknown.");
    }
}

/**
 * The four headers Laravel trusts, worked out from the request this server
 * received. Only a trusted proxy's own forwarded headers are believed.
 */
export function forwardedFor(
    request: IncomingRequest,
    options: ForwardingOptions,
): Record<string, string> {
    const peer = normalizeAddress(request.remoteAddress);

    if (peer === null) {
        throw new UnknownPeerError();
    }

    const viaProxy = isTrusted(peer, options.trustedProxies);
    const url = new URL(request.url);
    const proto = viaProxy
        ? last(request.headers.get('x-forwarded-proto'))
        : null;
    const host = viaProxy
        ? last(request.headers.get('x-forwarded-host'))
        : null;
    const pinned = options.frontendOrigin;

    return {
        'x-forwarded-for': clientAddress(
            peer,
            viaProxy ? request.headers.get('x-forwarded-for') : null,
            options.trustedProxies,
        ),
        'x-forwarded-host':
            pinned?.host ?? host ?? request.headers.get('host') ?? url.host,
        'x-forwarded-proto': pinned
            ? pinned.protocol.slice(0, -1)
            : proto === 'https' || proto === 'http'
              ? proto
              : url.protocol.slice(0, -1),
        'x-forwarded-prefix': options.prefix,
    };
}

/**
 * The browser's address. Without a trusted proxy that's the socket's peer.
 * Behind one, it's the rightmost address in X-Forwarded-For that isn't a
 * trusted proxy: anything to the left of it is whatever the browser sent.
 *
 * The walk stops at the first entry from the right that isn't an address,
 * such as `unknown` or an obfuscated name (RFC 7239): the trusted hop that
 * added it didn't know its client, and everything further left came from
 * that client, so the answer is the last trusted hop's own address, never
 * a value the client chose.
 */
export function clientAddress(
    peer: string,
    forwardedForHeader: string | null,
    trustedProxies: BlockList,
): string {
    if (forwardedForHeader === null) {
        return peer;
    }

    const chain = forwardedForHeader.split(',').map((entry) => entry.trim());
    let hop = peer;

    for (let index = chain.length - 1; index >= 0; index--) {
        const address = normalizeAddress(chain[index]);

        if (address === null) {
            return hop;
        }

        if (!isTrusted(address, trustedProxies)) {
            return address;
        }

        hop = address;
    }

    return hop;
}

/**
 * The headers to send on to Laravel: the browser's own, without the ones
 * that only describe this hop, and without any forwarded header the
 * browser (or anything in front) sent, since only forwardedFor()'s count.
 * A name with an underscore is dropped too: PHP reads "X_Forwarded_For"
 * and "X-Forwarded-For" as the same header, so either spelling could
 * stand in for ours.
 */
export function upstreamHeaders(
    incoming: Headers,
    forwarded: Record<string, string>,
): Headers {
    const headers = new Headers();
    const connection = (incoming.get('connection') ?? '')
        .split(',')
        .map((name) => name.trim().toLowerCase());

    incoming.forEach((value, name) => {
        if (
            !dropped.has(name) &&
            !name.startsWith('x-forwarded-') &&
            !name.includes('_') &&
            !connection.includes(name)
        ) {
            headers.set(name, value);
        }
    });

    for (const [name, value] of Object.entries(forwarded)) {
        headers.set(name, value);
    }

    return headers;
}

/**
 * Laravel's answer as this server sends it on: every Set-Cookie as it is,
 * without the headers that only describe that hop, and never cacheable.
 */
export function downstreamHeaders(upstream: Headers): Headers {
    const headers = new Headers();
    // fetch() has already decoded the body, so its length and encoding no
    // longer describe what's sent on.
    const decoded = upstream.has('content-encoding');

    upstream.forEach((value, name) => {
        if (
            name === 'set-cookie' ||
            // PHP's built-in server answers with the Host it was sent.
            name === 'host' ||
            hopByHop.has(name) ||
            (decoded &&
                (name === 'content-encoding' || name === 'content-length'))
        ) {
            return;
        }

        headers.set(name, value);
    });

    for (const cookie of upstream.getSetCookie()) {
        headers.append('set-cookie', cookie);
    }

    headers.set('cache-control', 'no-store, private');

    return headers;
}

/**
 * A comma-separated list of addresses and CIDR ranges, such as
 * "127.0.0.1,10.0.0.0/8,::1". An entry that's neither throws, rather than
 * trusting less (or more) than was meant.
 */
export function parseTrustedProxies(value: string | undefined): BlockList {
    const list = new BlockList();

    for (const entry of (value ?? '').split(',')) {
        const trimmed = entry.trim();

        if (trimmed === '') {
            continue;
        }

        const [address, bits, ...rest] = trimmed.split('/');
        const family = isIP(address);

        if (family === 0 || rest.length > 0) {
            throw new TypeError(
                `FRONTEND_TRUSTED_PROXIES: [${trimmed}] isn't an IP address or a CIDR range.`,
            );
        }

        const type = family === 4 ? 'ipv4' : 'ipv6';

        if (bits === undefined) {
            list.addAddress(address, type);
        } else {
            const prefix = Number(bits);

            if (!/^\d+$/.test(bits) || prefix > (family === 4 ? 32 : 128)) {
                throw new TypeError(
                    `FRONTEND_TRUSTED_PROXIES: [${trimmed}] has a bad prefix length.`,
                );
            }

            list.addSubnet(address, prefix, type);
        }
    }

    return list;
}

/** Hop-by-hop headers (RFC 9110), and ones fetch() sets itself. */
const hopByHop = new Set([
    'connection',
    'keep-alive',
    'proxy-authenticate',
    'proxy-authorization',
    'proxy-connection',
    'te',
    'trailer',
    'transfer-encoding',
    'upgrade',
]);

const dropped = new Set([
    ...hopByHop,
    // fetch() sets these for the request it makes.
    'host',
    'content-length',
    // Forwarded headers in any other spelling: only ours reach Laravel.
    'forwarded',
    'x-real-ip',
    'x-client-ip',
    'true-client-ip',
    'cf-connecting-ip',
    'x-original-forwarded-for',
]);

function isTrusted(address: string, list: BlockList): boolean {
    const family = isIP(address);

    return family !== 0 && list.check(address, family === 4 ? 'ipv4' : 'ipv6');
}

/**
 * An address as one IP, or null: "::ffff:127.0.0.1" (an IPv4 client on a
 * dual-stack socket) as "127.0.0.1", IPv6 zone IDs and brackets gone, and
 * a port dropped, as some proxies send it: "203.0.113.9:51234" and
 * "[2001:db8::1]:51234".
 */
export function normalizeAddress(value: string | undefined): string | null {
    if (value === undefined) {
        return null;
    }

    const address = value
        .replace(/^(\d+\.\d+\.\d+\.\d+):\d+$/, '$1')
        .replace(/^\[([^\]]*)\](?::\d+)?$/, '$1')
        .replace(/%.*$/, '')
        .replace(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i, '$1');

    return isIP(address) === 0 ? null : address;
}

/**
 * The rightmost value of a list header: the one the trusted proxy itself
 * added, rather than anything a client in front of it sent.
 */
function last(value: string | null): string | null {
    const item = value?.split(',').at(-1)?.trim();

    return item ? item : null;
}
