<?php

namespace Tests\Feature\Headless;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\Fluent\AssertableJson;
use Keyring\Enums\Assurance;
use Keyring\Facades\Keyring;
use Keyring\Factors\RecoveryCodes;
use Keyring\Models\Authenticator;
use Tests\TestCase;

/**
 * GET /api/me: the shared props every Inertia page gets, for a headless
 * frontend's layout, without the flashed status and alerts, which a
 * headless frontend gets in Keyring's answers instead.
 */
class MeTest extends TestCase
{
    use RefreshDatabase, RunsHeadless;

    public function test_a_guest_gets_the_shared_props_with_no_user()
    {
        $this->getJson(route('api.me'))
            ->assertOk()
            ->assertJson(fn (AssertableJson $json) => $json
                ->where('name', config('app.name'))
                ->where('auth', ['user' => null])
                ->where('replaceRecoveryCodes', false)
                ->where('sidebarOpen', true)
                ->missing('status')
                ->missing('statusMessage')
                ->missing('keyringAlerts')
                ->etc());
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
                ->where('replaceRecoveryCodes', false)
                ->where('sidebarOpen', true)
                ->etc());
    }

    /**
     * Keyring flashes statuses and alerts for the next page as well as
     * answering them, so reading them here too would show them twice.
     */
    public function test_it_leaves_out_what_keyring_flashed()
    {
        $this->actingAs(User::factory()->withSecondFactor()->create())
            ->withSession(['status' => 'device-revoked', 'keyring.alerts' => [['type' => 'second_factor_failed']]])
            ->getJson(route('api.me'))
            ->assertOk()
            ->assertJsonMissingPath('status')
            ->assertJsonMissingPath('statusMessage')
            ->assertJsonMissingPath('keyringAlerts');
    }

    public function test_it_has_the_sidebar_cookie()
    {
        $this->withCredentials()
            ->withUnencryptedCookie('sidebar_state', 'false')
            ->getJson(route('api.me'))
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
     * page with a 403, and headless mode lets this one through
     * (password_change_except), since the frontend's layout needs it.
     * Nothing else is.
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
        $this->getJson(route('profile.edit'))->assertForbidden()->assertJsonPath('status', 'change-password');
        $this->getJson(route('keyring.devices.index'))->assertForbidden()->assertJsonPath('status', 'change-password');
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
