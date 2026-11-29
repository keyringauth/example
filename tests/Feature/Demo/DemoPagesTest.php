<?php

namespace Tests\Feature\Demo;

use App\Demo\DemoLocator;
use App\Models\User;
use Database\Seeders\Demo\DemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Keyring\Devices\HeaderLocator;
use Tests\TestCase;

/**
 * What the demo adds to the welcome page and the dashboard.
 */
class DemoPagesTest extends TestCase
{
    use RefreshDatabase;

    /**
     * The front page introduces the two seeded accounts, with the
     * authenticator app secret as a QR code too.
     */
    public function test_the_welcome_page_has_the_demo_accounts()
    {
        $this->get(route('home'))->assertInertia(fn (Assert $page) => $page
            ->component('welcome')
            ->where('demoAccounts.password', 'password')
            ->where('demoAccounts.totpSecret', DemoSeeder::TOTP_SECRET)
            ->where('demoAccounts.recoveryCode', DemoSeeder::RECOVERY_CODES[0])
            ->where('demoAccounts.totpQr', fn (string $svg) => str_starts_with($svg, '<svg')));
    }

    /**
     * Some of the things to try depend on how the app was started.
     */
    public function test_the_dashboard_says_which_demo_settings_are_on()
    {
        $this->actingAs(User::factory()->withSecondFactor()->create());

        $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
            ->component('dashboard')
            ->where('demoSettings', [
                'locator' => null,
                'breachCheck' => ['signIns' => false, 'newPasswords' => false],
                'emailPreviews' => false,
            ]));

        config(['keyring.devices.locator' => DemoLocator::class, 'keyring.passwords.uncompromised' => true]);

        $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
            ->where('demoSettings.locator', 'demo')
            ->where('demoSettings.breachCheck', ['signIns' => true, 'newPasswords' => true]));

        config(['keyring.devices.locator' => HeaderLocator::class]);

        $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page->where('demoSettings.locator', 'cloudflare'));
    }

    /**
     * Left unset, Keyring checks new passwords in production, but sign ins
     * are only checked when the setting says so.
     */
    public function test_the_breach_check_card_tells_new_passwords_from_sign_ins()
    {
        $this->actingAs(User::factory()->withSecondFactor()->create());
        $this->app['env'] = 'production';
        // Unset, as the app ships. Nothing here calls the API.
        config(['keyring.passwords.uncompromised' => null]);

        $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
            ->where('demoSettings.breachCheck', ['signIns' => false, 'newPasswords' => true]));

        config(['keyring.passwords.uncompromised' => false]);

        $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
            ->where('demoSettings.breachCheck', ['signIns' => false, 'newPasswords' => false]));
    }
}
