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
 * resources/views/demo, which the kits' manifests exclude. The app reaches
 * it only through lines tagged @monorepo-only, which the export strips:
 *
 * - this provider, in bootstrap/providers.php
 * - its routes, required at the end of routes/web.php
 * - the props it adds to the welcome page, the dashboard and every page
 *   (WelcomeController, DashboardController, HandleInertiaRequests)
 * - its locator, "demo" in config/keyring.php and .env.example
 * - its pages, through the resolver in resources/js/app.tsx
 * - its extras on the login page (resources/js/pages/auth/login.tsx) and its
 *   links in the header and sidebar (app-header.tsx, app-sidebar.tsx)
 * - emailed codes, which KeyringServiceProvider registers for it to show
 *
 * The comments that mention it (DatabaseSeeder, KeyringServiceProvider,
 * config/keyring.php) are tagged too.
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
        // A cached config already has it (config:cache boots the app).
        $except = config('keyring.enrollment_except');

        if (! in_array('demo.state', $except, true)) {
            config(['keyring.enrollment_except' => [...$except, 'demo.state']]);
        }

        // Not only in the console: the reset link (DemoStateController) runs
        // example:reset during a web request. This only registers them for
        // when Artisan starts.
        $this->commands([ResetDemoAccounts::class, PrintDemoLinks::class]);
    }
}
