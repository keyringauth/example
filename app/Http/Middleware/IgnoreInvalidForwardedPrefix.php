<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Drops an X-Forwarded-Prefix that isn't one plain path, run right after
 * TrustProxies (bootstrap/app.php). Symfony puts a trusted proxy's prefix
 * in front of every URL url() builds as it is, so `.evil.example` would
 * make them https://app.example.evil.example/..., and `//evil.example` or
 * `/\evil.example` a link a browser follows to another host. Laravel only
 * trusts the prefix in headless mode (AppServiceProvider), from the
 * frontend's server, which sends `/backend` once.
 *
 * Symfony reads only the first of several values (`/a/..,/b` is `/a/..`),
 * so more than one, as a list or as several headers, is dropped, rather
 * than checked as a whole.
 */
class IgnoreInvalidForwardedPrefix
{
    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $prefixes = $request->headers->all('x-forwarded-prefix');

        if ($prefixes !== [] && (count($prefixes) > 1 || ! self::isValid((string) $prefixes[0]))) {
            $request->headers->remove('X-Forwarded-Prefix');
            $request->server->remove('HTTP_X_FORWARDED_PREFIX');
        }

        return $next($request);
    }

    /**
     * One path of plain segments (letters, digits, `.`, `_`, `~` and `-`),
     * each after a single `/`, with no `.` or `..` segment, and at most a
     * trailing `/`: nothing that could be read as a host, a query, a
     * fragment, an escape, a second value or a step up.
     */
    public static function isValid(string $prefix): bool
    {
        return preg_match('#^(/[A-Za-z0-9._~-]+)+/?$#D', $prefix) === 1
            && preg_match('#(^|/)\.{1,2}(/|$)#', $prefix) !== 1;
    }
}
