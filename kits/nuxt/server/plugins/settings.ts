import { defineNitroPlugin } from 'nitropack/runtime';
import { proxyOptions, trustedProxiesWarning } from '../lib/config';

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
});
