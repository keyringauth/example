import { getResponseHeader } from 'h3';
import { defineNitroPlugin } from 'nitropack/runtime';
import { withDocumentHeaders } from '../lib/security-headers';

/**
 * Every page Nuxt renders, error pages included, gets the security headers
 * Keyring sends with its own (lib/security-headers.ts). Laravel's answers,
 * which the proxy passes back, already have Keyring's.
 */
export default defineNitroPlugin((nitroApp) => {
    nitroApp.hooks.hook('render:response', (response, { event }) => {
        if (event.context.laravel) {
            return;
        }

        response.headers = withDocumentHeaders(
            response.headers ?? {},
            (name) => getResponseHeader(event, name) !== undefined,
        );
    });
});
