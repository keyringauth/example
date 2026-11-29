<?php

namespace Tests\Feature\Headless;

use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Keyring\Enums\Assurance;
use Keyring\Facades\Keyring;
use Keyring\Models\Authenticator;
use Keyring\Models\Device;
use Keyring\Notifications\RecoveryCodesGenerated;
use Tests\TestCase;

/**
 * FRONTEND_URL with a path of its own: the frontend's pages are under
 * https://app.example.test/app, so its security page is at
 * /app/settings/security, which isn't Laravel's path for it.
 */
class FrontendUnderAPathTest extends TestCase
{
    use RefreshDatabase;
    use RunsHeadless {
        RunsHeadless::setUp as headlessSetUp;
    }

    protected function setUp(): void
    {
        // With the trailing slash someone might well give it.
        $this->headlessEnv['FRONTEND_URL'] = 'https://app.example.test/app/';

        $this->headlessSetUp();
    }

    public function test_keyring_sends_users_under_the_path()
    {
        $this->assertSame('https://app.example.test/app', config('app.frontend_url'));
        $this->assertSame('https://app.example.test/app/dashboard', config('keyring.home'));
        $this->assertSame('https://app.example.test/app/settings/security', config('keyring.enrollment_url'));
        $this->assertSame('https://app.example.test/app/settings/security', config('keyring.password_change_url'));

        $this->getJson(route('well-known.passkeys'))->assertJsonPath('enroll', 'https://app.example.test/app/settings/security');
    }

    public function test_signing_in_goes_to_the_dashboard_under_the_path()
    {
        $user = User::factory()->create();

        $this->postJson(route('login.store'), ['email' => $user->email, 'password' => 'password'])
            ->assertOk()
            ->assertJsonPath('redirect', 'https://app.example.test/app/dashboard');
    }

    /**
     * Keyring lets through the route at enrollment_url's path, which here
     * is the frontend's and not Laravel's, so the security page's JSON is
     * let through by name instead.
     */
    public function test_someone_without_a_second_factor_still_reaches_the_security_page()
    {
        $this->actingAs(User::factory()->create())->withAssurance(Assurance::AAL1);

        $this->getJson(route('dashboard'))
            ->assertForbidden()
            ->assertJson(['status' => 'enroll-first', 'redirect' => 'https://app.example.test/app/settings/security']);

        $this->getJson(route('security.edit'))->assertOk()->assertJsonPath('props.hasSecondFactor', false);
        $this->getJson(route('api.me'))->assertOk();
    }

    public function test_someone_held_to_change_their_password_still_reaches_the_security_page()
    {
        $user = User::factory()->withSecondFactor()->create();
        Keyring::requirePasswordChange($user, 'Reported phished.');

        $this->actingAs($user)->withAssurance(Assurance::AAL2);

        $this->getJson(route('dashboard'))
            ->assertForbidden()
            ->assertJson(['status' => 'change-password', 'redirect' => 'https://app.example.test/app/settings/security']);

        $this->getJson(route('security.edit'))->assertOk()->assertJsonPath('props.mustChangePassword', true);
        $this->getJson(route('api.me'))->assertOk()->assertJsonPath('auth.user.id', $user->id);
    }

    public function test_emailed_links_start_under_the_path()
    {
        Notification::fake();
        $user = User::factory()->create();

        $this->postJson(route('password.email'), ['email' => $user->email])->assertOk();

        Notification::assertSentTo($user, ResetPassword::class, fn (ResetPassword $notification) => str_starts_with(
            $notification->toMail($user)->actionUrl,
            'https://app.example.test/app/reset-password/',
        ));
    }

    public function test_security_emails_link_to_the_security_page_under_the_path()
    {
        Notification::fake();
        $user = User::factory()->create();
        $totp = Authenticator::factory()->totp()->established()->for($user, 'authenticatable')->create();

        $this->actingAs($user)->verifiedWith($totp);
        $this->postJson(route('keyring.authenticators.store', 'recovery'))->assertOk();
        $this->postJson(route('keyring.authenticators.confirm', 'recovery'))->assertOk();

        $this->assertSame(
            'https://app.example.test/app/settings/security',
            Notification::sent($user, RecoveryCodesGenerated::class)->sole()->url,
        );
    }

    /**
     * A signed link is signed over Keyring's path, without the frontend's,
     * which the frontend leaves off when it asks Laravel.
     */
    public function test_a_signed_link_holds_without_the_path()
    {
        $user = User::factory()->create();
        $this->postJson(route('login.store'), ['email' => $user->email, 'password' => 'password'])->assertOk();
        $this->postJson(route('logout'))->assertNoContent();

        $link = Device::query()->sole()->revokeUrl();

        $this->assertStringStartsWith('https://app.example.test/app/devices/', $link);

        $this->getJson(substr($link, strlen('https://app.example.test/app')))
            ->assertOk()
            ->assertJsonPath('page', 'device-report');
    }
}
