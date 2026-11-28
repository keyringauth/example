<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Drops an X-Forwarded-Prefix that isn't a plain path, run right after
 * TrustProxies (bootstrap/app.php). Symfony puts a trusted proxy's prefix
 * in front of every URL url() builds as it is, so `.evil.example` would
 * make them https://app.example.evil.example/..., and `//evil.example` or
 * `/\evil.example` a link a browser follows to another host. Laravel only
 * trusts the prefix in headless mode (AppServiceProvider), from the
 * frontend's server, which sends `/backend`.
 */
class IgnoreInvalidForwardedPrefix
{
    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $prefixes = $request->headers->all('x-forwarded-prefix');

        if ($prefixes !== [] && ! collect($prefixes)->every(fn (?string $prefix) => self::isValid((string) $prefix))) {
            $request->headers->remove('X-Forwarded-Prefix');
            $request->server->remove('HTTP_X_FORWARDED_PREFIX');
        }

        return $next($request);
    }

    /**
     * A path that starts with a single `/`, with no `//`, backslash, `@`,
     * control character or `..` segment.
     */
    public static function isValid(string $prefix): bool
    {
        return str_starts_with($prefix, '/')
            && ! str_contains($prefix, '//')
            && ! preg_match('/[\\\\@\x00-\x1F\x7F]/', $prefix)
            && ! preg_match('#(^|/)\.\.(/|$)#', $prefix);
    }
}
