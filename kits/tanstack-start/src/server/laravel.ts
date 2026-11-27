import {
    appendResponseHeader,
    getRequest,
    setResponseHeader,
} from '@tanstack/react-start/server';
import type { LaravelAnswer } from '@/lib/laravel';
import { proxyOptions } from './config';
import { CookieJar } from './cookies';
import { forwardedFor } from './forwarding';
import { laravelUrl } from './proxy';

/**
 * The browser's headers a read from this server passes on to Laravel: its
 * cookies (the session), its browser (Keyring's SessionFingerprintChanged
 * signal compares it with the session's), and its language.
 */
const passedOn = ['cookie', 'user-agent', 'accept-language'] as const;

/**
 * What Laravel has set during each request being rendered, so a page's
 * next read sends it (cookies.ts). By the request itself: gone with it.
 */
const jars = new WeakMap<Request, CookieJar>();

/**
 * GET a path on Laravel while rendering a page for the browser that asked
 * for it: straight to Laravel (not through /backend), with that browser's
 * cookies and the forwarded headers the proxy would set, and every cookie
 * Laravel sets handed back to the browser, and sent with the page's next
 * read (cookies.ts). Only for reads: sign ins and
 * other writes go from the browser, so Keyring's rate limits and risk
 * signals see the user's own address.
 *
 * Everything here is scoped to this one request. Never hand a fetch with
 * one user's cookies to configureRequests(), which is process-global.
 */
export async function serverGet(path: string): Promise<LaravelAnswer> {
    const request = getRequest();
    let jar = jars.get(request);

    if (jar === undefined) {
        jar = new CookieJar();
        jars.set(request, jar);
    }

    const options = proxyOptions();
    const headers = new Headers({
        accept: 'application/json',
        'x-requested-with': 'XMLHttpRequest',
        ...forwardedFor(
            {
                url: request.url,
                headers: request.headers,
                remoteAddress: (request as Request & { ip?: string }).ip,
            },
            options,
        ),
    });

    for (const name of passedOn) {
        // What earlier reads for this page were given goes with this one,
        // as the browser would send it.
        const value =
            name === 'cookie'
                ? jar.header(request.headers.get(name))
                : request.headers.get(name);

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
        appendResponseHeader('set-cookie', cookie);
    }

    // A page rendered with someone's session is theirs alone.
    setResponseHeader('cache-control', 'no-store, private');

    const data: unknown =
        response.status === 204 ? {} : await response.json().catch(() => ({}));

    return {
        ok: response.ok,
        status: response.status,
        data: typeof data === 'object' && data !== null ? data : {},
    };
}
