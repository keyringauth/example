<?php

declare(strict_types=1);

namespace App\Support;

use Illuminate\Http\Request;
use LogicException;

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
     * A URL without a host, such as an empty APP_URL or one without its
     * scheme (example.com), throws rather than leaving the list empty,
     * which would trust every host.
     *
     * @return list<string>
     *
     * @throws LogicException
     */
    public static function trustedHosts(): array
    {
        $urls = ['APP_URL' => config('app.url')];

        if (self::headless()) {
            $urls['FRONTEND_URL'] = config('app.frontend_url');
        }

        $hosts = [];

        foreach ($urls as $name => $url) {
            $host = is_string($url) ? parse_url($url, PHP_URL_HOST) : null;

            if (! is_string($host) || $host === '') {
                throw new LogicException("{$name} has to be a full URL, such as https://example.com, for Laravel to know which hosts to answer for.");
            }

            $hosts[] = '^'.preg_quote(strtolower($host)).'$';
        }

        return array_values(array_unique($hosts));
    }
}
