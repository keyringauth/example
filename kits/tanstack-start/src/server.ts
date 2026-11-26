import handler from '@tanstack/react-start/server-entry';
import { proxyOptions } from './server/config';
import { laravelPath, proxyToLaravel } from './server/proxy';

/**
 * The server entry: /backend/* and /.well-known/passkey-endpoints go on to
 * Laravel, before TanStack Start sees them, and everything else is the
 * frontend's.
 */
export default {
    fetch(request: Request, options?: unknown): Response | Promise<Response> {
        if (laravelPath(new URL(request.url).pathname) !== null) {
            // srvx (TanStack Start's dev server, preview and server.mjs)
            // gives the socket's peer as `ip`, as long as its own trustProxy
            // option stays off: FRONTEND_TRUSTED_PROXIES decides instead.
            const ip = (request as Request & { ip?: string }).ip;

            return proxyToLaravel(request, ip, proxyOptions());
        }

        return handler.fetch(request, options as never);
    },
};
