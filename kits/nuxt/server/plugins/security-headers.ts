import { getResponseHeader, removeResponseHeader } from 'h3';
import { defineNitroPlugin } from 'nitropack/runtime';
import { withDocumentHeaders } from '../lib/security-headers';

/**
 * Every page Nuxt renders, error pages and redirects included, gets the
 * security headers Keyring sends with its own, and `Cache-Control:
 * no-store, private` (lib/security-headers.ts), and never Nuxt's
 * `X-Powered-By`. Laravel's answers, which the proxy passes back, already
 * have Keyring's.
 */
export default defineNitroPlugin((nitroApp) => {
    nitroApp.hooks.hook('render:response', (response, { event }) => {
        if (event.context.laravel) {
            return;
        }

        // Already on the response itself, which `response.headers` reads.
        removeResponseHeader(event, 'x-powered-by');

        const headers = { ...response.headers };

        delete headers['x-powered-by'];

        response.headers = withDocumentHeaders(
            headers,
            (name) => getResponseHeader(event, name) !== undefined,
        );
    });
});
