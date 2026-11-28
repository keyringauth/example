<?php

use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\IgnoreInvalidForwardedPrefix;
use App\Http\Middleware\TrustHosts;
use App\Support\Frontend;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Middleware\TrustHosts as LaravelTrustHosts;
use Illuminate\Http\Middleware\TrustProxies;
use Illuminate\Http\Request;
use Keyring\Http\Middleware\AddSecurityHeaders;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->encryptCookies(except: ['appearance', 'sidebar_state']);

        // Only APP_URL's host, and a headless frontend's, so no link url()
        // builds can follow a Host header someone made up. Laravel skips
        // this check locally and in the PHP tests, and the app's own
        // TrustHosts skips the health check at /up. It runs after
        // TrustProxies, not in Laravel's place before it, so the host it
        // checks is a trusted proxy's X-Forwarded-Host: the frontend's.
        $middleware->trustHosts(at: fn () => Frontend::trustedHosts(), subdomains: false);
        $middleware->replace(LaravelTrustHosts::class, []);
        // IgnoreInvalidForwardedPrefix drops an X-Forwarded-Prefix that
        // isn't a plain path before anything builds a URL with it.
        $middleware->replace(TrustProxies::class, [TrustProxies::class, IgnoreInvalidForwardedPrefix::class, TrustHosts::class]);

        // Keyring's security headers on the app's own pages too, as its own
        // routes have them: no framing (X-Frame-Options: DENY), nosniff, a
        // same-origin Referrer-Policy, no caching and an opener policy.
        $middleware->web(append: [
            HandleAppearance::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
            AddSecurityHeaders::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
