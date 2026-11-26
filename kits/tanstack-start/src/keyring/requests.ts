import { configureRequests } from '@keyringjs/keyring/react-headless';

let configured = false;

/**
 * Point @keyringjs/keyring at Laravel, once, in the browser only:
 * configureRequests() is one setting for the whole JavaScript process, so
 * on the server it would be every visitor's at once.
 *
 * Laravel is under /backend on this origin. `baseUrl` has to be a full URL,
 * so it's this page's origin with /backend on the end, and the `url` props
 * Keyring's pages post to (paths on Laravel) go there too. Every request is
 * same-origin, so the browser sends the session cookie, and Laravel's CSRF
 * check passes on Sec-Fetch-Site: same-origin. `csrfCookie` is for a
 * browser that doesn't send that header: before a write without the
 * XSRF-TOKEN cookie, json() fetches /api/me, which sets it. The root route
 * loads /api/me on every page anyway, so it's rarely needed.
 */
export function configureKeyringRequests(): void {
    if (configured || typeof window === 'undefined') {
        return;
    }

    configured = true;

    configureRequests({
        baseUrl: `${window.location.origin}/backend`,
        csrfCookie: '/api/me',
    });
}
