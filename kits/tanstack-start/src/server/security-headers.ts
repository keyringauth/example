/**
 * The headers Keyring's AddSecurityHeaders middleware sends with each of its
 * own responses, for every page this frontend renders, since Keyring's only
 * reach Laravel's answers. A page that sets its own keeps it: the pages
 * emailed links open send `Referrer-Policy: no-referrer`.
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

/** A response with the security headers added, when it's an HTML page. */
export function withDocumentHeaders(response: Response): Response {
    if (!response.headers.get('content-type')?.startsWith('text/html')) {
        return response;
    }

    const headers = new Headers(response.headers);

    for (const [name, value] of Object.entries(documentHeaders)) {
        if (!headers.has(name)) {
            headers.set(name, value);
        }
    }

    return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
    });
}
