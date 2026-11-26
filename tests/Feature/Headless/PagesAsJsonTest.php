<?php

namespace Tests\Feature\Headless;

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\User;
use App\Demo\DemoLocator;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Notification;
use Illuminate\Testing\Fluent\AssertableJson;
use Inertia\Testing\AssertableInertia as Assert;
use Keyring\Enums\Assurance;
use Keyring\Models\Authenticator;
use Tests\TestCase;

/**
 * The app's own pages answer a JSON request that isn't an Inertia visit
 * with the page's name and props, as Keyring answers its pages, for a
 * headless frontend. Inertia visits get what they always have.
 */
class PagesAsJsonTest extends TestCase
{
    use RefreshDatabase;

    public function test_inertia_is_the_default_mode()
    {
        $this->assertSame('inertia', config('app.frontend'));
        $this->assertTrue(config('keyring.pages'));
        $this->assertSame('/dashboard', config('keyring.home'));
        $this->assertSame('/settings/security', config('keyring.enrollment_url'));
        $this->assertSame('/settings/security', config('keyring.password_change_url'));
    }

    public function test_the_welcome_page_has_the_demo_accounts()
    {
        $this->getJson(route('home'))
            ->assertOk()
            ->assertJson(fn (AssertableJson $json) => $json
                ->where('page', 'welcome')
                ->has('props.demoAccounts', fn (AssertableJson $accounts) => $accounts
                    ->where('password', 'password')
                    ->whereType('totpSecret', 'string')
                    ->whereType('recoveryCode', 'string')
                    ->where('totpQr', fn (string $svg) => str_starts_with($svg, '<svg'))));
    }

    public function test_the_dashboard_says_which_demo_settings_are_on()
    {
        $this->actingAs(User::factory()->withSecondFactor()->create())
            ->getJson(route('dashboard'))
            ->assertOk()
            ->assertExactJson([
                'page' => 'dashboard',
                'props' => [
                    'demoSettings' => [
                        'locator' => null,
                        'breachCheck' => ['signIns' => false, 'newPasswords' => false],
                        'emailPreviews' => false,
                    ],
                ],
            ]);
    }

    public function test_the_profile_page_has_the_pending_email_change()
    {
        $user = User::factory()->withSecondFactor()->create();

        $this->actingAs($user)->getJson(route('profile.edit'))
            ->assertOk()
            ->assertExactJson(['page' => 'settings/profile', 'props' => ['mustVerifyEmail' => true, 'pendingEmail' => null]]);

        Notification::fake();

        $this->withAssurance(Assurance::AAL2)
            ->postJson(route('keyring.email.store'), ['email' => 'new@example.com'])
            ->assertOk()
            ->assertJsonPath('status', 'email-change-requested');

        $this->getJson(route('profile.edit'))
            ->assertOk()
            ->assertJsonPath('props.pendingEmail.email', 'new@example.com')
            ->assertJsonPath('props.pendingEmail.confirmed', false)
            ->assertJsonStructure(['props' => ['pendingEmail' => ['email', 'confirmed', 'needsCurrentConfirmation', 'expiresAt']]]);
    }

    public function test_the_security_page_has_everything_the_inertia_page_gets()
    {
        $user = User::factory()->create();
        $totp = Authenticator::factory()->totp()->for($user, 'authenticatable')->create(['name' => '1Password']);

        $this->actingAs($user)->withAssurance(Assurance::AAL2)
            ->getJson(route('security.edit'))
            ->assertOk()
            ->assertJsonPath('page', 'settings/security')
            ->assertJsonPath('props.authenticators.0.id', $totp->id)
            ->assertJsonPath('props.authenticators.0.name', '1Password')
            ->assertJsonPath('props.assurance', 'AAL2')
            ->assertJsonPath('props.hasSecondFactor', true)
            ->assertJsonPath('props.mustChangePassword', false)
            ->assertJsonCount(1, 'props.sessions')
            ->assertJsonPath('props.sessions.0.current', true)
            ->assertJsonStructure(['props' => ['authenticators', 'enrollable', 'devices', 'sessions', 'activity']]);
    }

    public function test_guests_get_a_401()
    {
        $this->getJson(route('dashboard'))->assertUnauthorized()->assertExactJson(['message' => 'Unauthenticated.']);
        $this->getJson(route('profile.edit'))->assertUnauthorized();
        $this->getJson(route('security.edit'))->assertUnauthorized();
        $this->patchJson(route('profile.update'), ['name' => 'Someone'])->assertUnauthorized();
        $this->deleteJson(route('profile.destroy'))->assertUnauthorized();
    }

    public function test_the_security_page_needs_a_recent_verification()
    {
        $user = User::factory()->withSecondFactor()->create();

        $this->actingAs($user)->freshAt(now()->subHour())
            ->getJson(route('security.edit'))
            ->assertStatus(423)
            ->assertJsonPath('redirect', route('keyring.confirm.challenge'));
    }

    public function test_someone_without_a_second_factor_is_sent_to_add_one_but_can_reach_the_security_page()
    {
        $user = User::factory()->create();

        $this->actingAs($user)->withAssurance(Assurance::AAL1)
            ->getJson(route('profile.edit'))
            ->assertForbidden()
            ->assertJson(['status' => 'enroll-first', 'redirect' => '/settings/security']);

        $this->getJson(route('security.edit'))
            ->assertOk()
            ->assertJsonPath('props.hasSecondFactor', false);
    }

    public function test_the_name_is_updated_with_a_status_in_the_body()
    {
        $user = User::factory()->withSecondFactor()->create();

        $this->actingAs($user)
            ->patchJson(route('profile.update'), ['name' => 'Test User'])
            ->assertOk()
            ->assertExactJson(['status' => 'profile-updated', 'message' => 'Profile updated.']);

        $this->assertSame('Test User', $user->refresh()->name);

        $this->patchJson(route('profile.update'), ['name' => ''])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('name');
    }

    public function test_deleting_the_account_needs_a_recent_verification()
    {
        $user = User::factory()->withSecondFactor()->create();

        $this->actingAs($user)->freshAt(now()->subHour())
            ->deleteJson(route('profile.destroy'))
            ->assertStatus(423)
            ->assertJsonPath('redirect', route('keyring.confirm.challenge'));

        $this->assertNotNull($user->fresh());
    }

    public function test_deleting_the_account_answers_204()
    {
        $user = User::factory()->withSecondFactor()->create();

        $this->actingAs($user)->withAssurance(Assurance::AAL2)
            ->deleteJson(route('profile.destroy'))
            ->assertNoContent();

        $this->assertGuest();
        $this->assertNull($user->fresh());
    }

    public function test_the_demo_location_picker_answers_204_with_the_cookie()
    {
        config(['keyring.devices.locator' => DemoLocator::class]);

        $this->postJson(route('demo-location'), ['place' => 'tokyo'])
            ->assertNoContent()
            ->assertCookie('demo_location', 'tokyo');

        $this->postJson(route('demo-location'), ['place' => 'atlantis'])
            ->assertUnprocessable();
    }

    /**
     * An Inertia visit sends X-Requested-With too, so it would count as JSON
     * if it weren't told apart by its X-Inertia header.
     */
    public function test_inertia_visits_still_get_the_inertia_page()
    {
        $this->actingAs(User::factory()->withSecondFactor()->create());

        $version = app(HandleInertiaRequests::class)->version(Request::create('/'));

        $this->withHeaders(['X-Inertia' => 'true', 'X-Inertia-Version' => (string) $version, 'X-Requested-With' => 'XMLHttpRequest'])
            ->get(route('dashboard'))
            ->assertOk()
            ->assertHeader('X-Inertia', 'true')
            ->assertJsonPath('component', 'dashboard')
            ->assertJsonPath('props.auth.user.email', fn (string $email) => $email !== '')
            ->assertJsonMissingPath('page');

        $this->flushHeaders()->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('dashboard')->has('demoSettings')->has('keyringAlerts'));
    }
}
