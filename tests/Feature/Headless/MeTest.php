<?php

namespace Tests\Feature\Headless;

use App\Models\User;
use App\Demo\DemoLocator;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\Fluent\AssertableJson;
use Keyring\Enums\Assurance;
use Keyring\Facades\Keyring;
use Keyring\Factors\RecoveryCodes;
use Keyring\Models\Authenticator;
use Tests\TestCase;

/**
 * GET /api/me: the shared props every Inertia page gets, for a headless
 * frontend's layout.
 */
class MeTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_guest_gets_the_shared_props_with_no_user()
    {
        $this->getJson(route('api.me'))
            ->assertOk()
            ->assertExactJson([
                'name' => config('app.name'),
                'auth' => ['user' => null],
                'status' => null,
                'statusMessage' => null,
                'keyringAlerts' => [],
                'replaceRecoveryCodes' => false,
                'demoLocation' => null,
                'sidebarOpen' => true,
            ]);
    }

    public function test_a_signed_in_user_gets_themselves()
    {
        $user = User::factory()->withSecondFactor()->create(['name' => 'Taylor', 'email' => 'taylor@example.com']);

        $this->actingAs($user)->getJson(route('api.me'))
            ->assertOk()
            ->assertJson(fn (AssertableJson $json) => $json
                ->where('name', config('app.name'))
                ->has('auth.user', fn (AssertableJson $user) => $user
                    ->where('name', 'Taylor')
                    ->where('email', 'taylor@example.com')
                    ->whereType('id', 'integer')
                    ->whereType('email_verified_at', 'string')
                    ->missing('password')
                    ->missing('remember_token')
                    ->etc())
                ->where('status', null)
                ->where('statusMessage', null)
                ->where('keyringAlerts', [])
                ->where('replaceRecoveryCodes', false)
                ->where('demoLocation', null)
                ->where('sidebarOpen', true));
    }

    public function test_it_has_the_status_keyring_flashed_with_its_message()
    {
        $this->actingAs(User::factory()->withSecondFactor()->create())
            ->withSession(['status' => 'device-revoked'])
            ->getJson(route('api.me'))
            ->assertJsonPath('status', 'device-revoked')
            ->assertJsonPath('statusMessage', __('keyring::status.device-revoked'));
    }

    public function test_it_has_the_demo_locations_and_the_sidebar_cookie()
    {
        config(['keyring.devices.locator' => DemoLocator::class]);

        $this->withCredentials()
            ->withCookie('demo_location', 'tokyo')
            ->withUnencryptedCookie('sidebar_state', 'false')
            ->getJson(route('api.me'))
            ->assertJsonPath('demoLocation.current', 'tokyo')
            ->assertJsonPath('demoLocation.places.tokyo', ['city' => 'Tokyo', 'country' => 'JP'])
            ->assertJsonPath('sidebarOpen', false);
    }

    /**
     * Every page sends someone without a second factor to add one, but the
     * page they're sent to needs its layout.
     */
    public function test_it_answers_someone_who_still_has_to_add_a_second_factor()
    {
        $this->actingAs(User::factory()->create())->withAssurance(Assurance::AAL1)
            ->getJson(route('api.me'))
            ->assertOk()
            ->assertJsonPath('auth.user.email', fn (string $email) => $email !== '');
    }

    /**
     * Keyring's password hold answers every route but the password change
     * page with a 403, and has no list of routes to let through, so the app
     * swaps in its own middleware for this one.
     */
    public function test_it_answers_someone_held_until_they_change_their_password()
    {
        $user = User::factory()->withSecondFactor()->create();
        Keyring::requirePasswordChange($user, 'Reported phished.');

        $this->actingAs($user)->withAssurance(Assurance::AAL2)
            ->getJson(route('dashboard'))
            ->assertForbidden()
            ->assertJsonPath('status', 'change-password');

        $this->getJson(route('api.me'))->assertOk()->assertJsonPath('auth.user.id', $user->id);
        $this->getJson(route('security.edit'))->assertOk()->assertJsonPath('props.mustChangePassword', true);
    }

    public function test_it_says_when_to_make_new_recovery_codes()
    {
        $user = User::factory()->withSecondFactor()->create();
        $codes = Authenticator::factory()->recoveryCodes()->for($user, 'authenticatable')->create();

        $this->actingAs($user)->getJson(route('api.me'))->assertJsonPath('replaceRecoveryCodes', false);

        $codes->forceFill(['meta' => [...$codes->meta ?? [], RecoveryCodes::USED_AT => now()->getTimestamp()]])->save();

        $this->actingAs($user->fresh())->getJson(route('api.me'))->assertJsonPath('replaceRecoveryCodes', true);
    }
}
