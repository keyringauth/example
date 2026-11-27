/**
 * The headers Keyring's AddSecurityHeaders middleware sends with each of its
 * own responses, for every page this frontend renders, since Keyring's only
 * reach Laravel's answers. A page that sets its own keeps it: the pages
 * emailed links open send `Referrer-Policy: no-referrer` (their route rules
 * in nuxt.config.ts).
 *
 * - X-Frame-Options: DENY, so no other site can frame the sign in,
 *   challenge and confirm pages, or the one-button pages emailed links
 *   open, and line its own button up over them.
 * - X-Content-Type-Options: nosniff.
 * - Referrer-Policy: same-origin, so other sites never see a page's URL.
 * - Cross-Origin-Opener-Policy: same-origin-allow-popups, so a site that
 *   opens one of these pages keeps no handle on its window.
 */
export const documentHeaders: Record<string, string> = {
    'x-frame-options': 'DENY',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'same-origin',
    'cross-origin-opener-policy': 'same-origin-allow-popups',
};

type HeaderValue = string | number | readonly string[] | undefined;

/**
 * A page's headers with the security headers added, when it's an HTML page.
 * `alreadySet` says which the response has already been given some other
 * way (a route rule), which keep their own value too.
 */
export function withDocumentHeaders<T extends Record<string, HeaderValue>>(
    headers: T,
    alreadySet: (name: string) => boolean = () => false,
): T {
    const present = new Map(
        Object.keys(headers).map((name) => [name.toLowerCase(), name]),
    );
    const type = headers[present.get('content-type') ?? 'content-type'];

    if (typeof type !== 'string' || !type.startsWith('text/html')) {
        return headers;
    }

    const added: Record<string, string> = {};

    for (const [name, value] of Object.entries(documentHeaders)) {
        if (!present.has(name) && !alreadySet(name)) {
            added[name] = value;
        }
    }

    return { ...headers, ...added };
}
