import { appendResponseHeader, setResponseHeader, type H3Event } from 'h3';
import { proxyOptions } from './config';
import { CookieJar } from './cookies';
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
 * Laravel sets handed back to the browser, and sent with the page's next
 * read (lib/cookies.ts). Only for reads: sign ins and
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
    // What earlier reads for this page were given goes with this one, as
    // the browser would send it (lib/cookies.ts).
    const context = event.context as { laravelCookies?: CookieJar };
    const jar = (context.laravelCookies ??= new CookieJar());

    const cookies = jar.header(incoming.get('cookie'));

    if (cookies === null) {
        incoming.delete('cookie');
    } else {
        incoming.set('cookie', cookies);
    }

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
    // used "remember me" cookie, which ends the session next time. The next
    // read for this page sends them too.
    const setCookies = response.headers.getSetCookie();

    jar.take(setCookies);

    for (const cookie of setCookies) {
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
