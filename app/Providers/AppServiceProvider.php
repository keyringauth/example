<?php

namespace App\Providers;

use App\Support\Frontend;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\DevCommands;
use Illuminate\Http\Middleware\TrustProxies;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();

        // A headless frontend passes /backend on to one address
        // (LARAVEL_URL, port 8000 or SERVER_PORT), so `composer dev` serves
        // there or stops, rather than moving to the next free port while
        // the frontend's proxy reaches whatever else is on that one.
        if (Frontend::headless()) {
            DevCommands::artisan('serve --tries=0', 'server');
        }

        if ($proxies = config('app.trusted_proxies')) {
            TrustProxies::at($proxies === '*' ? '*' : explode(',', $proxies));

            // Only the headers a headless frontend's proxy sets (see
            // docs/headless-api.md), not Laravel's default X-Forwarded-Port
            // and AWS ELB header: the port comes with the host, as in
            // X-Forwarded-Host: localhost:3000.
            TrustProxies::withHeaders(
                Request::HEADER_X_FORWARDED_FOR |
                Request::HEADER_X_FORWARDED_HOST |
                Request::HEADER_X_FORWARDED_PROTO |
                Request::HEADER_X_FORWARDED_PREFIX
            );
        }
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }
}
