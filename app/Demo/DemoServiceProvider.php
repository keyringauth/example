<?php

namespace App\Demo;

use App\Demo\Console\PrintDemoLinks;
use App\Demo\Console\ResetDemoAccounts;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\Demo\DemoSeeder;
use Illuminate\Support\ServiceProvider;

/**
 * The demo that keyringphp.com and the browser tests run: the demo accounts,
 * the location picker, the links into each state of the app and the email
 * gallery. Only the monorepo has it. Everything it needs is in app/Demo,
 * routes/demo.php, database/seeders/Demo, resources/js/demo and
 * resources/views/demo, which the kits' manifests exclude, and the app
 * reaches it through lines tagged @monorepo-only, which the export strips:
 * this provider (bootstrap/providers.php), its routes (routes/web.php), the
 * props it adds to the welcome page, the dashboard and every page
 * (WelcomeController, DashboardController, HandleInertiaRequests), its
 * locator (config/keyring.php) and its pages (resources/js/app.tsx).
 */
class DemoServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        // `php artisan db:seed` and `migrate --seed` make the demo accounts
        // here, not DatabaseSeeder's test user.
        $this->app->bind(DatabaseSeeder::class, DemoSeeder::class);
    }

    public function boot(): void
    {
        // The local-only links into each state of the app (example:links)
        // stay open to someone who still has to add a second factor.
        config(['keyring.enrollment_except' => [...config('keyring.enrollment_except'), 'demo.state']]);

        if ($this->app->runningInConsole()) {
            $this->commands([ResetDemoAccounts::class, PrintDemoLinks::class]);
        }
    }
}
