import { BACKEND_PREFIX, type ProxyOptions } from './proxy';
import { parseTrustedProxies } from './forwarding';

let options: ProxyOptions | undefined;

/**
 * The proxy's settings, read from the environment once:
 *
 * - LARAVEL_URL: where Laravel is, from this server. Laravel has to trust
 *   this server as a proxy, which it does from loopback in headless mode,
 *   so run both on one host. Required in production. In development and
 *   tests it defaults to http://127.0.0.1:8000, where `php artisan serve`
 *   listens.
 * - FRONTEND_URL: this frontend's own address, such as https://example.com
 *   (Laravel's APP_URL on one origin). X-Forwarded-Host and -Proto are
 *   always taken from it, never from the request, so a forged Host can't
 *   reach Laravel. Required in production. In development and tests,
 *   without it, they come from the request (or a trusted proxy).
 * - FRONTEND_TRUSTED_PROXIES: proxies in front of this server, such as
 *   nginx or Caddy, whose X-Forwarded-For (and, without FRONTEND_URL,
 *   X-Forwarded-Proto and X-Forwarded-Host) are believed. Addresses or CIDR
 *   ranges, separated by commas. Empty by default: no forwarded header the
 *   browser sends counts. Behind a proxy, set it: otherwise every visitor
 *   is the proxy's address to Laravel, and they all share Keyring's rate
 *   limits (trustedProxiesWarning()).
 *
 * Production is a built server (`vp build`), whatever NODE_ENV says, and
 * any NODE_ENV but `development` and `test`, unset included: the defaults
 * are for `vp dev` and the tests alone.
 */
export function proxyOptions(
    env: Record<string, string | undefined> = process.env,
): ProxyOptions {
    options ??= readOptions(env);

    return options;
}

export function readOptions(
    env: Record<string, string | undefined>,
    built: boolean = import.meta.env.PROD,
): ProxyOptions {
    const production = isProduction(env, built);

    for (const name of ['LARAVEL_URL', 'FRONTEND_URL']) {
        if (production && !env[name]) {
            throw new Error(`Set ${name}: it's required in production.`);
        }
    }

    return {
        laravelUrl: env.LARAVEL_URL || 'http://127.0.0.1:8000',
        trustedProxies: parseTrustedProxies(env.FRONTEND_TRUSTED_PROXIES),
        prefix: BACKEND_PREFIX,
        frontendOrigin: env.FRONTEND_URL
            ? frontendOrigin(env.FRONTEND_URL)
            : undefined,
    };
}

/**
 * Whether this is a built server (`built`, Vite's import.meta.env.PROD,
 * true in a production build), or NODE_ENV is anything but `development`
 * or `test`. A built server started with NODE_ENV=development is still
 * one in production.
 */
export function isProduction(
    env: Record<string, string | undefined> = process.env,
    built: boolean = import.meta.env.PROD,
): boolean {
    return built || (env.NODE_ENV !== 'development' && env.NODE_ENV !== 'test');
}

/**
 * What to warn about as a production server starts with no
 * FRONTEND_TRUSTED_PROXIES, or undefined. Behind a reverse proxy on the
 * same host (nginx, Caddy), every request then comes from 127.0.0.1, so
 * every visitor is that one address to Laravel, and they all share
 * Keyring's rate limits.
 */
export function trustedProxiesWarning(
    options: ProxyOptions,
): string | undefined {
    if (options.trustedProxies.rules.length > 0) {
        return undefined;
    }

    return (
        'FRONTEND_TRUSTED_PROXIES is empty, so forwarded addresses are ignored. ' +
        "Behind a reverse proxy, every visitor shows up as the proxy's address " +
        "and they all share Keyring's rate limits: set it to the proxy's " +
        'address, such as 127.0.0.1 for one on this host.'
    );
}

function frontendOrigin(value: string): URL {
    const url = new URL(value);

    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
        throw new TypeError(`FRONTEND_URL must be an http or https URL.`);
    }

    return new URL(url.origin);
}
