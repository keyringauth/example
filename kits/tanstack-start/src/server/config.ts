import { BACKEND_PREFIX, type ProxyOptions } from './proxy';
import { parseTrustedProxies } from './forwarding';

let options: ProxyOptions | undefined;

/**
 * The proxy's settings, read from the environment once:
 *
 * - LARAVEL_URL: where Laravel is, from this server (http://127.0.0.1:8000
 *   by default). Laravel has to trust this server as a proxy, which it does
 *   from loopback in headless mode, so run both on one host.
 * - FRONTEND_TRUSTED_PROXIES: proxies in front of this server, such as
 *   nginx or Caddy, whose X-Forwarded-For, X-Forwarded-Proto and
 *   X-Forwarded-Host are believed. Addresses or CIDR ranges, separated by
 *   commas. Empty by default: no forwarded header the browser sends counts.
 */
export function proxyOptions(): ProxyOptions {
    options ??= {
        laravelUrl: process.env.LARAVEL_URL || 'http://127.0.0.1:8000',
        trustedProxies: parseTrustedProxies(
            process.env.FRONTEND_TRUSTED_PROXIES,
        ),
        prefix: BACKEND_PREFIX,
    };

    return options;
}
