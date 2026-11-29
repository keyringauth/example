<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Middleware\TrustHosts as Middleware;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Exception\SuspiciousOperationException;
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
            // Checked now, rather than wherever the host is first read.
            // Laravel's exception handler answers the exception with a 400,
            // as it does any of Symfony's RequestExceptionInterface
            // (prepareException()), which the tests assert.
            try {
                $request->getHost();
            } catch (SuspiciousOperationException $e) {
                $this->forgetHost($request);

                throw $e;
            }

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

    /**
     * Takes the refused host off the request, so that once the trusted
     * hosts are cleared above, getHost() is '' for the rest of it, as it
     * is in stock Laravel, and the exception renderer, a request logger or
     * a terminate callback never reads the made-up host back. getHost()
     * reads a trusted proxy's X-Forwarded-Host (or Forwarded) first, then
     * the Host header, SERVER_NAME (which some servers fill in from Host)
     * and SERVER_ADDR.
     */
    protected function forgetHost(Request $request): void
    {
        $request->headers->remove('X-Forwarded-Host');
        $request->headers->remove('Forwarded');
        $request->headers->set('Host', '');

        foreach (['HTTP_HOST', 'HTTP_X_FORWARDED_HOST', 'HTTP_FORWARDED', 'SERVER_NAME', 'SERVER_ADDR'] as $key) {
            $request->server->remove($key);
        }
    }
}
