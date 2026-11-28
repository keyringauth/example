/**
 * The production server: `npm run build`, then `npm start`. It serves the
 * built assets, and hands everything else to the app's server entry, which
 * passes /backend/*, /.well-known/passkey-endpoints and the emails' images
 * on to Laravel.
 *
 * HOST and PORT say where it listens (localhost:3000 by default), and
 * LARAVEL_URL and FRONTEND_URL are required (see the README). Keep it on
 * the same host as Laravel, which trusts the forwarded headers it sets from
 * loopback only. srvx's own trustProxy option stays off: the proxy reads
 * the socket's address itself, and FRONTEND_TRUSTED_PROXIES says which
 * proxies in front of it to believe.
 */
import { fileURLToPath } from 'node:url';
import { serve } from 'srvx';
import { staticMiddleware } from 'srvx/static';

process.env.NODE_ENV ??= 'production';

const { default: app } = await import('./dist/server/server.js');

serve({
    hostname: process.env.HOST || 'localhost',
    port: Number(process.env.PORT || 3000),
    // The proxy's own cap (MAX_BODY_BYTES in src/server/proxy.ts) holds
    // without this; this one stops a larger body at the socket.
    maxRequestBodySize: 256 * 1024,
    // Node's own limits, far shorter than its defaults (5 minutes for a
    // whole request, 1 for its headers), so a slow client can't hold a
    // connection open for long. Checked every 5 seconds rather than 30, so
    // they're kept to. Run a reverse proxy in front too (see the README).
    node: {
        requestTimeout: 30_000,
        headersTimeout: 10_000,
        connectionsCheckingInterval: 5_000,
    },
    middleware: [
        staticMiddleware({
            dir: fileURLToPath(new URL('./dist/client', import.meta.url)),
            dotfiles: false,
        }),
    ],
    fetch: (request) => app.fetch(request),
});
