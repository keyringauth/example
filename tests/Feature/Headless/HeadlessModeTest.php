<?php

namespace Tests\Feature\Headless;

use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Cookie\CookieValuePrefix;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

/**
 * APP_FRONTEND=headless: a TanStack Start or Nuxt frontend on one origin,
 * passing /backend/* on to Laravel. Laravel renders no pages, and Keyring
 * sends users to the frontend's.
 */
class HeadlessModeTest extends TestCase
{
    use RefreshDatabase, RunsHeadless;

    public function test_keyring_sends_users_to_the_frontends_pages()
    {
        $this->assertSame('headless', config('app.frontend'));
        $this->assertSame('https://app.example.test', config('app.frontend_url'));
        $this->assertFalse(config('keyring.pages'));
        $this->assertSame('https://app.example.test/dashboard', config('keyring.home'));
        $this->assertSame('https://app.example.test/settings/security', config('keyring.enrollment_url'));
        $this->assertSame('https://app.example.test/settings/security', config('keyring.password_change_url'));
        $this->assertContains('api.me', config('keyring.enrollment_except'));
    }

    public function test_password_managers_are_sent_to_the_frontends_security_page()
    {
        $this->getJson(route('well-known.passkeys'))->assertExactJson([
            'enroll' => 'https://app.example.test/settings/security',
            'manage' => 'https://app.example.test/settings/security',
        ]);
    }

    public function test_emailed_links_open_the_frontend()
    {
        Notification::fake();
        $user = User::factory()->create();

        $this->postJson(route('password.email'), ['email' => $user->email])->assertOk();

        Notification::assertSentTo($user, ResetPassword::class, fn (ResetPassword $notification) => str_starts_with(
            $notification->toMail($user)->actionUrl,
            'https://app.example.test/reset-password/',
        ));
    }

    public function test_the_apps_pages_only_answer_json()
    {
        $this->get(route('home'))->assertNotFound();
        $this->getJson(route('home'))->assertOk()->assertJsonPath('page', 'welcome');

        $this->actingAs(User::factory()->withSecondFactor()->create());

        $this->get(route('dashboard'))->assertNotFound();
        $this->getJson(route('dashboard'))->assertOk()->assertJsonPath('page', 'dashboard');
    }

    public function test_keyrings_pages_only_answer_json()
    {
        $this->get(route('login'))->assertNotFound();

        $this->getJson(route('login'))
            ->assertOk()
            ->assertExactJson(['page' => 'login', 'props' => ['canResetPassword' => true, 'canRegister' => true, 'status' => null]]);

        $this->getJson(route('register'))->assertOk()->assertJsonPath('page', 'register');
        $this->getJson(route('password.request'))->assertOk()->assertJsonPath('page', 'forgot-password');
    }

    /**
     * A sign in sends the user to the frontend's dashboard, and the
     * dashboard to the frontend's security page until they have a second
     * factor. Laravel's own security page shares that path, so its JSON
     * gets through, as does /api/me for the layout.
     */
    public function test_signing_in_goes_to_the_frontend()
    {
        $user = User::factory()->create();

        $this->postJson(route('login.store'), ['email' => $user->email, 'password' => 'password'])
            ->assertOk()
            ->assertExactJson(['status' => 'authenticated', 'redirect' => 'https://app.example.test/dashboard']);

        $this->getJson(route('dashboard'))
            ->assertForbidden()
            ->assertJson(['status' => 'enroll-first', 'redirect' => 'https://app.example.test/settings/security']);

        $this->getJson(route('api.me'))->assertOk()->assertJsonPath('auth.user.id', $user->id);
        $this->getJson(route('security.edit'))->assertOk()->assertJsonPath('props.hasSecondFactor', false);
    }

    /**
     * Opening the emailed verification link signed out flashes a status for
     * the login page, and the JSON client only gets a 401. It's kept until
     * /api/me hands it over, once.
     */
    public function test_a_status_only_flashed_to_the_session_comes_back_from_api_me_once()
    {
        $user = User::factory()->unverified()->create();
        $link = URL::temporarySignedRoute('verification.verify', now()->addHour(), ['id' => $user->id, 'hash' => sha1($user->email)], absolute: false);

        $this->getJson($link)->assertUnauthorized();

        // Another request first, such as the frontend loading its login page.
        $this->getJson(route('login'))->assertOk();

        $this->getJson(route('api.me'))
            ->assertJsonPath('status', 'sign-in-to-verify')
            ->assertJsonPath('statusMessage', __('keyring::status.sign-in-to-verify'));

        $this->getJson(route('api.me'))
            ->assertJsonPath('status', null)
            ->assertJsonPath('statusMessage', null);
    }

    /**
     * Signing in flashes the "was this you?" alerts it finds, which a JSON
     * sign in never answers with.
     */
    public function test_was_this_you_alerts_come_back_from_api_me_once()
    {
        $alerts = [['type' => 'second_factor_failed', 'factor' => 'totp', 'at' => now()->toIso8601String(), 'ip' => '203.0.113.7']];

        Route::middleware('web')->post('_test/sign-in', function () use ($alerts) {
            session()->flash('keyring.alerts', $alerts);

            return response()->json(['status' => 'authenticated']);
        });

        $user = User::factory()->withSecondFactor()->create();

        $this->actingAs($user)->postJson('_test/sign-in')->assertOk();

        // The frontend's dashboard loads its page before its layout asks.
        $this->getJson(route('dashboard'))->assertOk();

        $this->getJson(route('api.me'))->assertJsonPath('keyringAlerts', $alerts);
        $this->getJson(route('api.me'))->assertJsonPath('keyringAlerts', []);
    }

    /**
     * The frontend's server passes the browser's requests on, and Laravel
     * trusts it (127.0.0.1) to say which host, scheme and prefix they were
     * for, so the URLs in Keyring's answers are the browser's.
     */
    public function test_urls_are_built_from_the_frontends_forwarded_headers()
    {
        $this->actingAs(User::factory()->withSecondFactor()->create())->freshAt(now()->subHour())
            ->withServerVariables(['REMOTE_ADDR' => '127.0.0.1'])
            ->withHeaders([
                'X-Forwarded-For' => '203.0.113.9',
                'X-Forwarded-Host' => 'app.example.test',
                'X-Forwarded-Proto' => 'https',
                'X-Forwarded-Port' => '443',
                'X-Forwarded-Prefix' => '/backend',
            ])
            ->getJson(route('security.edit', absolute: false))
            ->assertStatus(423)
            ->assertJsonPath('redirect', 'https://app.example.test/backend/confirm');
    }

    public function test_writes_need_the_csrf_token_or_a_same_origin_fetch()
    {
        $this->enforceCsrf();

        $user = User::factory()->withSecondFactor()->create();
        $this->actingAs($user)->withSession(['_token' => 'the-token']);

        // A form posted from another site, or a fetch() without the header.
        $this->patchJson(route('profile.update'), ['name' => 'Mallory'])->assertStatus(419);
        $this->withHeader('Sec-Fetch-Site', 'cross-site')->patchJson(route('profile.update'), ['name' => 'Mallory'])->assertStatus(419);
        $this->withHeader('Sec-Fetch-Site', 'same-site')->patchJson(route('profile.update'), ['name' => 'Mallory'])->assertStatus(419);
        $this->flushHeaders()->postJson(route('logout'))->assertStatus(419);
        $this->assertSame($user->name, $user->refresh()->name);

        // The browser's own fetch() on one origin.
        $this->withHeader('Sec-Fetch-Site', 'same-origin')
            ->patchJson(route('profile.update'), ['name' => 'Taylor'])
            ->assertOk();

        // The XSRF-TOKEN cookie's value as a header, as the browser package's
        // json() and axios send it.
        $this->flushHeaders()
            ->withHeader('X-XSRF-TOKEN', Crypt::encrypt(CookieValuePrefix::create('XSRF-TOKEN', Crypt::getKey()).'the-token', false))
            ->patchJson(route('profile.update'), ['name' => 'Otwell'])
            ->assertOk();

        $this->assertSame('Otwell', $user->refresh()->name);
    }

    public function test_reads_set_the_xsrf_token_cookie()
    {
        $this->getJson(route('api.me'))->assertOk()->assertCookie('XSRF-TOKEN');
    }

    /**
     * Laravel skips the CSRF check under test. Put it back.
     */
    private function enforceCsrf(): void
    {
        $this->app->bind(PreventRequestForgery::class, fn ($app) => new class($app, $app['encrypter']) extends PreventRequestForgery
        {
            protected function runningUnitTests()
            {
                return false;
            }
        });
    }
}
