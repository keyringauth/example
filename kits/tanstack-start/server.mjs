/**
 * The production server: `npm run build`, then `npm start`. It serves the
 * built assets, and hands everything else to the app's server entry, which
 * passes /backend/* and /.well-known/passkey-endpoints on to Laravel.
 *
 * HOST and PORT say where it listens (localhost:3000 by default). Keep it
 * on the same host as Laravel, which trusts the forwarded headers it sets
 * from loopback only. srvx's own trustProxy option stays off: the proxy
 * reads the socket's address itself, and FRONTEND_TRUSTED_PROXIES says
 * which proxies in front of it to believe.
 */
import { serve } from 'srvx';
import { staticMiddleware } from 'srvx/static';
import app from './dist/server/server.js';

serve({
    hostname: process.env.HOST || 'localhost',
    port: Number(process.env.PORT || 3000),
    middleware: [
        staticMiddleware({
            dir: new URL('./dist/client', import.meta.url).pathname,
            dotfiles: false,
        }),
    ],
    fetch: (request) => app.fetch(request),
});
