import { appendResponseHeader, setResponseHeader, type H3Event } from 'h3';
import { proxyOptions } from './config';
import { forwardedFor } from './forwarding';
import { incomingHeaders, incomingUrl, remoteAddress } from './incoming';
import { laravelUrl } from './proxy';

/** What Laravel answered a read with, whatever its status. */
export interface LaravelAnswer<T = Record<string, any>> {
    ok: boolean;
    status: number;
    data: T;
}

/**
 * The browser's headers a read from this server passes on to Laravel: its
 * cookies (the session), its browser (Keyring's SessionFingerprintChanged
 * signal compares it with the session's), and its language.
 */
const passedOn = ['cookie', 'user-agent', 'accept-language'] as const;

/**
 * GET a path on Laravel while rendering a page for the browser that asked
 * for it: straight to Laravel (not through /backend), with that browser's
 * cookies and the forwarded headers the proxy would set, and every cookie
 * Laravel sets handed back to the browser. Only for reads: sign ins and
 * other writes go from the browser, so Keyring's rate limits and risk
 * signals see the user's own address.
 *
 * Not with Nuxt's useRequestFetch(), which passes the browser's cookies on
 * but drops the ones Laravel sets. Everything here is scoped to this one
 * request, `event`. Never hand a fetch with one user's cookies to
 * configureRequests(), which is one setting for the whole process.
 */
export async function serverGet(
    event: H3Event,
    path: string,
): Promise<LaravelAnswer> {
    const options = proxyOptions();
    const incoming = incomingHeaders(event);
    const headers = new Headers({
        accept: 'application/json',
        'x-requested-with': 'XMLHttpRequest',
        ...forwardedFor(
            {
                url: incomingUrl(event).href,
                headers: incoming,
                remoteAddress: remoteAddress(event),
            },
            options,
        ),
    });

    for (const name of passedOn) {
        const value = incoming.get(name);

        if (value !== null) {
            headers.set(name, value);
        }
    }

    const response = await fetch(laravelUrl(options.laravelUrl, path), {
        headers,
        redirect: 'manual',
        cache: 'no-store',
    });

    // Keyring can move the session to a new record on any request, and sets
    // new cookies when it does. Dropping them would leave the browser with a
    // used "remember me" cookie, which ends the session next time.
    for (const cookie of response.headers.getSetCookie()) {
        appendResponseHeader(event, 'set-cookie', cookie);
    }

    // A page rendered with someone's session is theirs alone.
    setResponseHeader(event, 'cache-control', 'no-store, private');

    const data: unknown =
        response.status === 204 ? {} : await response.json().catch(() => ({}));

    return {
        ok: response.ok,
        status: response.status,
        data:
            typeof data === 'object' && data !== null
                ? (data as Record<string, any>)
                : {},
    };
}
