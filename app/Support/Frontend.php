<?php

declare(strict_types=1);

namespace App\Support;

use Illuminate\Http\Request;

/**
 * Who builds the pages: the Inertia app Laravel serves, or a headless
 * frontend that calls Laravel with fetch (APP_FRONTEND, config/app.php).
 */
final class Frontend
{
    public static function headless(): bool
    {
        return config('app.frontend') === 'headless';
    }

    /**
     * A request that wants JSON rather than a page: fetch() from a headless
     * frontend, but not an Inertia visit, which sends X-Requested-With too.
     * The same test Keyring makes for its own answers.
     */
    public static function wantsJson(Request $request): bool
    {
        return $request->expectsJson() && ! $request->hasHeader('X-Inertia');
    }

    /**
     * The hosts Laravel answers for (TrustHosts, bootstrap/app.php), as
     * patterns: APP_URL's, and in headless mode FRONTEND_URL's, exactly,
     * without their subdomains. A request for any other host is refused
     * before a link is built from it. Requests a headless frontend's server
     * passes on carry the browser's host in X-Forwarded-Host, which counts
     * here only from a trusted proxy (config/app.php).
     *
     * @return list<string>
     */
    public static function trustedHosts(): array
    {
        $urls = [config('app.url')];

        if (self::headless()) {
            $urls[] = config('app.frontend_url');
        }

        $hosts = [];

        foreach ($urls as $url) {
            $host = is_string($url) ? parse_url($url, PHP_URL_HOST) : null;

            if (is_string($host) && $host !== '') {
                $hosts[] = '^'.preg_quote(strtolower($host)).'$';
            }
        }

        return array_values(array_unique($hosts));
    }
}
