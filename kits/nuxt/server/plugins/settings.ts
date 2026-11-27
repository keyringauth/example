import { defineNitroPlugin } from 'nitropack/runtime';
import { proxyOptions } from '../lib/config';

/**
 * In a production build (`nuxt build`), however it's started:
 *
 * - A missing LARAVEL_URL or FRONTEND_URL (or a bad
 *   FRONTEND_TRUSTED_PROXIES) stops the server as it starts, not on its
 *   first request.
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

    proxyOptions();

    if (!process.env.NITRO_HOST && !process.env.HOST) {
        process.env.HOST = 'localhost';
    }
});
