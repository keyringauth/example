import { defineNitroPlugin } from 'nitropack/runtime';
import { proxyOptions } from '../lib/config';

/**
 * In production, a missing LARAVEL_URL or FRONTEND_URL (or a bad
 * FRONTEND_TRUSTED_PROXIES) stops the server as it starts, not on its
 * first request.
 */
export default defineNitroPlugin(() => {
    if (process.env.NODE_ENV === 'production') {
        proxyOptions();
    }
});
