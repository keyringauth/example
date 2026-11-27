import { send, setResponseHeaders, setResponseStatus } from 'h3';
import { defineNitroErrorHandler } from 'nitropack/runtime';
import { incomingUrl } from './lib/incoming';
import { documentCacheControl } from './lib/security-headers';

/**
 * The answer to a request that failed and asked for JSON (or came from
 * curl, or is under /api/), after Nuxt's own error handler, which renders
 * app/error.vue for a browser and leaves these to Nitro's. Nitro's answers
 * with the request's URL as X-Forwarded-Host and -Proto say, whoever sent
 * them, so this answers in its place: the same body, its `url` only the
 * path, as Nuxt's error page has it, and never cacheable. Added after
 * Nuxt's handler in nuxt.config.ts.
 */
export default defineNitroErrorHandler(
    async (error, event, { defaultHandler }) => {
        const { status, statusText, headers, body } = await defaultHandler(
            error,
            event,
            { json: true },
        );
        const url = incomingUrl(event);

        setResponseHeaders(event, {
            ...headers,
            'cache-control': documentCacheControl,
        });
        setResponseStatus(event, status, statusText);

        return send(
            event,
            typeof body === 'string'
                ? body
                : JSON.stringify(
                      { ...body, url: url.pathname + url.search },
                      null,
                      2,
                  ),
        );
    },
);
