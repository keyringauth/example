<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Middleware\TrustHosts as Middleware;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Laravel's TrustHosts, run after TrustProxies rather than before it
 * (bootstrap/app.php), so the host it checks is X-Forwarded-Host when a
 * trusted proxy, such as a headless frontend's server, sent the request,
 * and the Host header otherwise. Laravel's own order checks the Host
 * header alone, which a headless frontend's server sets to Laravel's
 * address (127.0.0.1:8000), and so refuses every request it passes on.
 */
class TrustHosts extends Middleware
{
    /**
     * The health check route (withRouting(health: ...) in bootstrap/app.php),
     * which a load balancer calls by the server's address, not its host.
     * It builds no links, so it answers at any host.
     */
    public const HEALTH_PATH = 'up';

    /**
     * @param  Closure(Request): Response  $next
     * @return Response
     */
    public function handle(Request $request, $next)
    {
        if (! $this->shouldSpecifyTrustedHosts() || $request->is(self::HEALTH_PATH)) {
            return $next($request);
        }

        Request::setTrustedHosts(array_filter($this->hosts()));

        try {
            // Checked now, while a made-up host still gets a 400 here,
            // rather than wherever the host is first read.
            $request->getHost();

            return $next($request);
        } finally {
            // Symfony keeps trusted hosts in static properties, which
            // outlive the request under Octane. The next request's
            // TrustProxies reads its host before this runs, and has to
            // read it unchecked, or a headless frontend's Host would be
            // refused there.
            Request::setTrustedHosts([]);
        }
    }
}
