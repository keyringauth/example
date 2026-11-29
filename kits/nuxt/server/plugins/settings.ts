import { Server as HttpServer } from 'node:http';
import { Server as HttpsServer } from 'node:https';
import { defineNitroPlugin } from 'nitropack/runtime';
import { proxyOptions, trustedProxiesWarning } from '../lib/config';

/**
 * Node's limits on a slow client, far shorter than its defaults (5 minutes
 * for a whole request, 1 for its headers), checked every 5 seconds rather
 * than 30, so they're kept to. Nitro has no setting for them, so they're
 * set on its server as it starts listening.
 */
export const REQUEST_TIMEOUT_MS = 30_000;
export const HEADERS_TIMEOUT_MS = 10_000;
const CHECK_EVERY_MS = 5_000;

/**
 * In a production build (`nuxt build`), however it's started:
 *
 * - A missing LARAVEL_URL or FRONTEND_URL (or a bad
 *   FRONTEND_TRUSTED_PROXIES) stops the server as it starts, not on its
 *   first request.
 * - An empty FRONTEND_TRUSTED_PROXIES is warned about: behind a reverse
 *   proxy, every visitor would share Keyring's rate limits.
 * - It listens on localhost unless HOST (or NITRO_HOST) says otherwise,
 *   where Nitro's own default is every interface. Plugins run before
 *   Nitro's node server reads HOST, so this holds when
 *   .output/server/index.mjs is started directly too, not only through
 *   `npm start` (server.mjs).
 * - Its server gives a client 30 seconds to send a whole request and 10
 *   to send its headers. A reverse proxy in front should have limits of
 *   its own too (see the README).
 */
export default defineNitroPlugin(() => {
    if (import.meta.dev) {
        return;
    }

    const warning = trustedProxiesWarning(proxyOptions());

    if (warning) {
        console.warn(`[keyring] ${warning}`);
    }

    if (!process.env.NITRO_HOST && !process.env.HOST) {
        process.env.HOST = 'localhost';
    }

    limitSlowClients();
});

/**
 * Plugins run before Nitro's node server is made and starts listening, so
 * the next HTTP or HTTPS server to listen is Nitro's: it's given the
 * timeouts, and listen() is put back as it was for any after it.
 */
function limitSlowClients(): void {
    const servers = [HttpServer, HttpsServer] as const;
    const originals = servers.map((Server) =>
        Object.getOwnPropertyDescriptor(Server.prototype, 'listen'),
    );

    const restore = () =>
        servers.forEach((Server, index) => {
            const original = originals[index];

            if (original) {
                Object.defineProperty(Server.prototype, 'listen', original);
            } else {
                delete (Server.prototype as { listen?: unknown }).listen;
            }
        });

    for (const Server of servers) {
        Server.prototype.listen = function (
            this: HttpServer,
            ...args: Parameters<HttpServer['listen']>
        ) {
            restore();
            this.requestTimeout = REQUEST_TIMEOUT_MS;
            this.headersTimeout = HEADERS_TIMEOUT_MS;
            // Read when it starts listening, not only by the constructor.
            Object.assign(this, {
                connectionsCheckingInterval: CHECK_EVERY_MS,
            });

            // listen() as it was, now restore() has put it back.
            return this.listen(...args);
        } as HttpServer['listen'];
    }
}
