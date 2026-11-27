import { defineEventHandler } from 'h3';
import { proxyOptions } from '../lib/config';
import { incomingRequest, remoteAddress, requestPath } from '../lib/incoming';
import { laravelPath, proxyToLaravel } from '../lib/proxy';

/**
 * /backend/*, /.well-known/passkey-endpoints and the emails' images go on
 * to Laravel, before Nuxt sees them (lib/proxy.ts). Not with h3's
 * proxyRequest(), which passes on whatever headers the browser sent:
 * forwarded ones included.
 */
export default defineEventHandler(async (event) => {
    if (laravelPath(requestPath(event)) === null) {
        return;
    }

    // Laravel's answer goes back as it is, without the headers the
    // frontend's own pages get (plugins/security-headers.ts).
    event.context.laravel = true;

    const request = incomingRequest(event);

    try {
        return await proxyToLaravel(
            request,
            remoteAddress(event),
            proxyOptions(),
        );
    } catch (error) {
        // The browser went away (a page left mid-request, a passkey
        // prompt's request given up): nobody is left to answer.
        if (request.signal.aborted) {
            return new Response(null, { status: 499 });
        }

        throw error;
    }
});
