<?php

namespace Tests\Feature\Demo;

use App\Models\User;
use Database\Seeders\Demo\DemoSeeder;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

/**
 * The reset link runs example:reset in a web request, where the app isn't
 * running in the console. The tests always are, so this one boots the app
 * as a web server would.
 */
class DemoResetLinkTest extends TestCase
{
    use RefreshDatabase;

    public function createApplication(): Application
    {
        $this->setRunningInConsole('false');

        try {
            return parent::createApplication();
        } finally {
            $this->setRunningInConsole(null);
        }
    }

    public function test_the_reset_link_puts_the_demo_accounts_back_over_http()
    {
        $this->assertFalse($this->app->runningInConsole());

        $this->seed(DemoSeeder::class);
        User::query()->where('email', 'demo@keyring.test')->update(['name' => 'Changed']);

        $this->app['env'] = 'local';
        Route::middleware('web')->group(base_path('routes/web.php'));
        Route::getRoutes()->refreshNameLookups();

        $this->get(URL::temporarySignedRoute('demo.state', now()->addHour(), ['state' => 'reset'], absolute: false))
            ->assertRedirect('/login');

        $this->assertNotSame('Changed', User::query()->where('email', 'demo@keyring.test')->sole()->name);
    }

    protected function setRunningInConsole(?string $value): void
    {
        if ($value === null) {
            unset($_ENV['APP_RUNNING_IN_CONSOLE'], $_SERVER['APP_RUNNING_IN_CONSOLE']);
            putenv('APP_RUNNING_IN_CONSOLE');
        } else {
            $_ENV['APP_RUNNING_IN_CONSOLE'] = $_SERVER['APP_RUNNING_IN_CONSOLE'] = $value;
            putenv("APP_RUNNING_IN_CONSOLE={$value}");
        }
    }
}
