import handler from '@tanstack/react-start/server-entry';
import { proxyOptions } from './server/config';
import { laravelPath, proxyToLaravel } from './server/proxy';
import { withDocumentHeaders } from './server/security-headers';

// In production, a missing LARAVEL_URL or FRONTEND_URL stops the server as
// it starts, not on its first request.
if (process.env.NODE_ENV === 'production') {
    proxyOptions();
}

/**
 * The server entry: /backend/*, /.well-known/passkey-endpoints and the
 * emails' images go on to Laravel, before TanStack Start sees them, and
 * everything else is the frontend's, its pages sent with the security
 * headers Keyring sends with its own.
 */
export default {
    async fetch(request: Request, options?: unknown): Promise<Response> {
        if (laravelPath(new URL(request.url).pathname) !== null) {
            // srvx (TanStack Start's dev server, preview and server.mjs)
            // gives the socket's peer as `ip`, as long as its own trustProxy
            // option stays off: FRONTEND_TRUSTED_PROXIES decides instead.
            const ip = (request as Request & { ip?: string }).ip;

            return proxyToLaravel(request, ip, proxyOptions());
        }

        return withDocumentHeaders(
            await handler.fetch(request, options as never),
        );
    },
};
