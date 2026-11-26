<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Illuminate\Testing\TestResponse;
use Keyring\Devices\HeaderLocator;
use Keyring\Devices\NullLocator;
use Keyring\Models\SecurityEvent;
use Keyring\Notifications\SuspiciousActivity;
use Tests\TestCase;

class LocationsTest extends TestCase
{
    use RefreshDatabase;

    public function test_keyring_locator_picks_the_locator()
    {
        $this->assertSame(NullLocator::class, $this->locatorFor(null));
        $this->assertSame(HeaderLocator::class, $this->locatorFor('cloudflare'));
        $this->assertSame(NullLocator::class, $this->locatorFor('something else'));
    }

    public function test_without_a_locator_devices_have_no_location()
    {
        $user = User::factory()->create();

        $this->post(route('login.store'), ['email' => $user->email, 'password' => 'password'], ['CF-IPCountry' => 'NL']);

        $this->assertAuthenticatedAs($user);
        $this->assertNull($user->devices()->sole()->location);
    }

    public function test_behind_cloudflare_a_sign_in_is_where_its_headers_say()
    {
        config(['keyring.devices.locator' => HeaderLocator::class]);
        $user = User::factory()->create();

        $this->post(route('login.store'), ['email' => $user->email, 'password' => 'password'], [
            'CF-IPCountry' => 'NL',
            'CF-IPCity' => 'Amsterdam',
        ]);

        $this->assertAuthenticatedAs($user);
        $this->assertSame(['country' => 'NL', 'city' => 'Amsterdam'], $user->devices()->sole()->location);
    }

    /**
     * Paris is a new country, but close enough to London to have got there.
     * Only a second factor is asked for, and this user hasn't one yet.
     */
    public function test_a_new_country_alone_lets_the_sign_in_through()
    {
        config(['keyring.devices.locator' => HeaderLocator::class]);
        $user = User::factory()->create();
        $this->signInFrom($user, 'london');
        $this->post(route('logout'));

        $this->signInFrom($user, 'paris');

        $this->assertAuthenticatedAs($user);
        $this->assertContains('FR', $user->devices()->pluck('location')->pluck('country'));
    }

    /**
     * Tokyo a minute after London is a new country and impossible travel:
     * 90 together, which refuses the sign in and emails the owner.
     */
    public function test_impossible_travel_to_a_new_country_refuses_the_sign_in()
    {
        config(['keyring.devices.locator' => HeaderLocator::class]);
        $user = User::factory()->create();
        $this->signInFrom($user, 'london');
        $this->post(route('logout'));

        Notification::fake();

        $this->signInFrom($user, 'tokyo')->assertSessionHasErrors('email');

        $this->assertGuest();
        Notification::assertSentTo($user, SuspiciousActivity::class);
        $denied = SecurityEvent::query()->where('type', 'risk_denied')->sole();
        $this->assertGreaterThanOrEqual(90, $denied->meta['score']);
        $this->assertContains('Signing in from a new country (JP).', $denied->meta['reasons']);
        $this->assertNotEmpty(preg_grep('/km from the last sign in/', $denied->meta['reasons']));
    }

    /**
     * A sign in from one of the places, as Cloudflare's headers say. London
     * and Paris are under 500 km apart, so going between them is a new
     * country but not impossible travel. Tokyo is far enough from either
     * for both.
     */
    private function signInFrom(User $user, string $place): TestResponse
    {
        [$country, $city, $latitude, $longitude] = [
            'london' => ['GB', 'London', 51.5072, -0.1276],
            'paris' => ['FR', 'Paris', 48.8566, 2.3522],
            'tokyo' => ['JP', 'Tokyo', 35.6762, 139.6503],
        ][$place];

        return $this->post(route('login.store'), ['email' => $user->email, 'password' => 'password'], [
            'CF-IPCountry' => $country,
            'CF-IPCity' => $city,
            'CF-IPLatitude' => (string) $latitude,
            'CF-IPLongitude' => (string) $longitude,
        ]);
    }

    /**
     * The locator config/keyring.php picks for a KEYRING_LOCATOR.
     */
    private function locatorFor(?string $env, string $appEnv = 'testing'): string
    {
        $saved = $_SERVER;
        $_SERVER['KEYRING_LOCATOR'] = $env;
        $_SERVER['APP_ENV'] = $appEnv;

        if ($env === null) {
            unset($_SERVER['KEYRING_LOCATOR']);
        }

        try {
            return (require config_path('keyring.php'))['devices']['locator'];
        } finally {
            $_SERVER = $saved;
        }
    }
}
