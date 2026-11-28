<?php

namespace Tests\Feature\Headless;

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Cookie\CookieValuePrefix;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\URL;
use Keyring\Devices\DeviceManager;
use Keyring\Enums\Assurance;
use Keyring\Facades\Keyring;
use PragmaRX\Google2FA\Google2FA;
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
        $this->assertContains('security.edit', config('keyring.enrollment_except'));
        $this->assertSame(['security.edit', 'api.me'], config('keyring.password_change_except'));
        $this->assertSame('127.0.0.1,::1', config('app.trusted_proxies'));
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

    public function test_the_verification_email_opens_the_frontend()
    {
        Notification::fake();

        $this->postJson(route('register.store'), [
            'name' => 'Taylor',
            'email' => 'taylor@example.com',
            'password' => 'a-long-new-passphrase',
            'password_confirmation' => 'a-long-new-passphrase',
        ])->assertSuccessful();

        $user = User::query()->where('email', 'taylor@example.com')->sole();

        Notification::assertSentTo($user, VerifyEmail::class, fn (VerifyEmail $notification) => str_starts_with(
            $notification->toMail($user)->actionUrl,
            'https://app.example.test/email/verify/'.$user->id.'/',
        ));
    }

    /**
     * Anything but JSON is a 404, an Inertia visit included: there's no
     * Inertia app to answer.
     */
    public function test_an_inertia_visit_gets_a_404()
    {
        $inertia = [
            'X-Inertia' => 'true',
            'X-Inertia-Version' => (string) (new HandleInertiaRequests)->version(Request::create('/')),
            'X-Requested-With' => 'XMLHttpRequest',
            'Accept' => 'text/html, application/xhtml+xml',
        ];

        $this->withHeaders($inertia)->get(route('home'))->assertNotFound();
        $this->withHeaders($inertia)->get(route('login'))->assertNotFound();

        $this->actingAs(User::factory()->withSecondFactor()->create());

        $this->withHeaders($inertia)->get(route('dashboard'))->assertNotFound();
    }

    /**
     * A request that isn't JSON from a guest or a held user is sent on,
     * as Laravel and Keyring send anyone: a guest to /login, a held user to
     * the frontend's security page. Only the rest get the 404.
     */
    public function test_a_page_visit_from_a_guest_or_a_held_user_is_redirected()
    {
        $this->get(route('dashboard'))->assertRedirect(route('login'));

        $this->actingAs(User::factory()->create())->withAssurance(Assurance::AAL1)
            ->get(route('dashboard'))
            ->assertRedirect('https://app.example.test/settings/security');
    }

    /**
     * Only the security page's JSON and /api/me are let through a hold, so
     * a held user can't write anything else, nor see the other settings
     * (the security page itself still asks for a recent verification).
     */
    public function test_a_user_held_to_add_a_second_factor_can_only_read_the_security_page_and_api_me()
    {
        $user = User::factory()->create();
        $this->actingAs($user)->withAssurance(Assurance::AAL1);

        $this->patchJson(route('profile.update'), ['name' => 'Mallory'])
            ->assertForbidden()
            ->assertJsonPath('status', 'enroll-first');
        $this->deleteJson(route('profile.destroy'))
            ->assertForbidden()
            ->assertJsonPath('status', 'enroll-first');
        $this->getJson(route('appearance.edit'))
            ->assertForbidden()
            ->assertJsonPath('status', 'enroll-first');
        $this->getJson(route('security.edit'))->assertOk();
        $this->getJson(route('api.me'))->assertOk();

        $this->assertNotSame('Mallory', $user->refresh()->name);
    }

    public function test_a_user_held_to_change_their_password_can_only_read_the_security_page_and_api_me()
    {
        $user = User::factory()->withSecondFactor()->create();
        Keyring::requirePasswordChange($user, 'Reported phished.');
        $this->actingAs($user)->withAssurance(Assurance::AAL2);

        $this->patchJson(route('profile.update'), ['name' => 'Mallory'])
            ->assertForbidden()
            ->assertJsonPath('status', 'change-password');
        $this->getJson(route('appearance.edit'))
            ->assertForbidden()
            ->assertJsonPath('status', 'change-password');
        $this->getJson(route('security.edit'))->assertOk();
        $this->getJson(route('api.me'))->assertOk();

        $this->assertNotSame('Mallory', $user->refresh()->name);
    }

    /**
     * When Keyring ends the session, /api/me says so once with the
     * signed-out 401, then answers as it does for any guest.
     */
    public function test_api_me_answers_signed_out_once_when_keyring_ends_the_session()
    {
        $user = User::factory()->create();
        $this->postJson(route('login.store'), ['email' => $user->email, 'password' => 'password'])->assertOk();
        $this->getJson(route('api.me'))->assertOk()->assertJsonPath('auth.user.id', $user->id);

        // Two hours unused ends a session.
        $this->travel(3)->hours();

        $this->getJson(route('api.me'))
            ->assertUnauthorized()
            ->assertJsonPath('status', 'signed-out')
            ->assertJsonPath('page', 'login');

        $this->getJson(route('api.me'))->assertOk()->assertJsonPath('auth.user', null);
    }

    public function test_the_apps_pages_only_answer_json()
    {
        $this->get(route('home'))->assertNotFound();
        $this->getJson(route('home'))->assertOk()->assertJsonPath('page', 'welcome');

        $this->actingAs(User::factory()->withSecondFactor()->create());

        $this->get(route('dashboard'))->assertNotFound();
        $this->getJson(route('dashboard'))->assertOk()->assertJsonPath('page', 'dashboard');
    }

    /**
     * The props are the signed-in user's, so nothing may keep them, as
     * Keyring keeps nothing of its own pages.
     */
    public function test_the_apps_pages_and_api_me_are_never_cached()
    {
        $this->getJson(route('home'))->assertHeader('Cache-Control', 'no-store, private');
        $this->getJson(route('api.me'))->assertHeader('Cache-Control', 'no-store, private');

        $this->actingAs(User::factory()->withSecondFactor()->create());

        $this->getJson(route('dashboard'))->assertHeader('Cache-Control', 'no-store, private');
        $this->getJson(route('profile.edit'))->assertHeader('Cache-Control', 'no-store, private');
        $this->getJson(route('api.me'))->assertHeader('Cache-Control', 'no-store, private');
        $this->getJson(route('login'))->assertHeader('Cache-Control', 'no-store, private');
    }

    /**
     * The appearance page has no props, since the theme is kept in the
     * browser, but it answers like every other page. /settings is the
     * Inertia app's redirect, which a headless frontend does itself.
     */
    public function test_the_appearance_page_answers_json_and_settings_has_no_redirect()
    {
        $this->actingAs(User::factory()->withSecondFactor()->create());

        $this->get(route('appearance.edit'))->assertNotFound();
        // An object, not an array: assertExactJson can't tell {} from [].
        $this->assertSame(
            '{"page":"settings\\/appearance","props":{}}',
            $this->getJson(route('appearance.edit'))->assertOk()->getContent(),
        );

        $this->get('/settings')->assertNotFound();
        $this->getJson('/settings')->assertNotFound();
    }

    /**
     * Laravel's default CORS config answers api/* for any origin. No other
     * origin may read /api/me, since it says who's signed in.
     */
    public function test_no_other_origin_may_read_api_me()
    {
        $this->actingAs(User::factory()->withSecondFactor()->create());

        $this->withHeader('Origin', 'https://elsewhere.example')
            ->getJson(route('api.me'))
            ->assertOk()
            ->assertHeaderMissing('Access-Control-Allow-Origin')
            ->assertHeaderMissing('Access-Control-Allow-Credentials');

        $this->withHeaders(['Origin' => 'https://elsewhere.example', 'Access-Control-Request-Method' => 'GET'])
            ->options(route('api.me'))
            ->assertHeaderMissing('Access-Control-Allow-Origin');
    }

    public function test_keyrings_pages_only_answer_json()
    {
        $this->get(route('login'))->assertNotFound();

        $this->getJson(route('login'))
            ->assertOk()
            ->assertExactJson(['page' => 'login', 'props' => ['canResetPassword' => true, 'canRegister' => true, 'providers' => [], 'status' => null]]);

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
            ->assertExactJson(['status' => 'authenticated', 'redirect' => 'https://app.example.test/dashboard', 'alerts' => []]);

        $this->getJson(route('dashboard'))
            ->assertForbidden()
            ->assertJson(['status' => 'enroll-first', 'redirect' => 'https://app.example.test/settings/security']);

        $this->getJson(route('api.me'))->assertOk()->assertJsonPath('auth.user.id', $user->id);
        $this->getJson(route('security.edit'))->assertOk()->assertJsonPath('props.hasSecondFactor', false);
    }

    /**
     * A sign in answers with its "was this you?" alerts, so a headless
     * frontend has them without reading the session. Here the second sign
     * in, from a browser the account already knows, got a code wrong first.
     */
    public function test_a_sign_in_answers_with_its_was_this_you_alerts()
    {
        $user = User::factory()->withSecondFactor()->create();
        $secret = $user->keyring->all()->firstWhere('factor', 'totp')->secret;
        // The code for the clock as the test has moved it.
        $code = fn () => app(Google2FA::class)->oathTotp($secret, intdiv(now()->getTimestamp(), 30));

        $this->postJson(route('login.store'), ['email' => $user->email, 'password' => 'password'])->assertStatus(202);

        $device = $this->postJson(route('keyring.login.verify', 'totp'), ['code' => $code()])
            ->assertOk()
            ->assertExactJson(['status' => 'authenticated', 'redirect' => 'https://app.example.test/dashboard', 'alerts' => []])
            ->getCookie($name = app(DeviceManager::class)->cookie());

        $this->assertNotNull($device);
        $this->postJson(route('logout'))->assertNoContent();

        $this->travel(1)->minutes();

        // fetch() sends the browser's cookies with JSON requests.
        $this->withCredentials()->withCookie($name, $device->getValue())
            ->postJson(route('login.store'), ['email' => $user->email, 'password' => 'password'])
            ->assertStatus(202);
        $this->postJson(route('keyring.login.verify', 'totp'), ['code' => '000000'])->assertUnprocessable();

        $alerts = $this->postJson(route('keyring.login.verify', 'totp'), ['code' => $code()])
            ->assertOk()
            ->assertJsonPath('status', 'authenticated')
            ->assertJsonPath('redirect', 'https://app.example.test/dashboard')
            ->assertJsonPath('alerts.0.type', 'second_factor_failed')
            ->assertJsonPath('alerts.0.factor', 'totp')
            ->json('alerts');

        $this->assertCount(1, $alerts);
        $this->assertSame(['type', 'factor', 'at', 'ip'], array_keys($alerts[0]));

        // Not handed over a second time: /api/me has no flashed fields.
        $this->getJson(route('api.me'))->assertOk()->assertJsonMissingPath('keyringAlerts')->assertJsonMissingPath('status');
    }

    /**
     * Opening the emailed verification link signed out answers the status
     * with its 401, and flashes nothing for the login page to find.
     */
    public function test_a_verification_link_opened_signed_out_answers_sign_in_to_verify()
    {
        $user = User::factory()->unverified()->create();
        $link = URL::temporarySignedRoute('verification.verify', now()->addHour(), ['id' => $user->id, 'hash' => sha1($user->email)], absolute: false);

        $this->getJson($link)
            ->assertUnauthorized()
            ->assertExactJson([
                'status' => 'sign-in-to-verify',
                'message' => __('keyring::status.sign-in-to-verify'),
                'page' => 'login',
                'redirect' => route('login'),
            ]);

        $this->getJson(route('login'))->assertOk()->assertJsonPath('props.status', null);
    }

    /**
     * A challenge with no sign in waiting, such as the frontend's challenge
     * page opened on its own or after the sign in expired, names the login
     * page with the reason on the email field, rather than redirecting.
     */
    public function test_a_challenge_with_no_pending_sign_in_names_the_login_page()
    {
        foreach ([fn () => $this->getJson(route('keyring.login.challenge')), fn () => $this->postJson(route('keyring.login.verify', 'totp'), ['code' => '123456'])] as $request) {
            $request()
                ->assertUnprocessable()
                ->assertJsonPath('page', 'login')
                ->assertJsonValidationErrors('email');
        }
    }

    /**
     * Where registration hides who has an account, an unverified address
     * never gets a signed-in session, so a verified route answers 401. With
     * KEYRING_REVEAL_TAKEN=true it does, and Laravel answers 403.
     */
    public function test_an_unverified_address_gets_a_401_or_with_reveal_taken_a_403()
    {
        $user = User::factory()->unverified()->withSecondFactor()->create();

        // Signing in is refused as if the password were wrong, so there's
        // no session, and a verified route answers Laravel's plain 401.
        $this->postJson(route('login.store'), ['email' => $user->email, 'password' => 'password'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('email');
        $this->assertGuest();
        $this->getJson(route('dashboard'))
            ->assertUnauthorized()
            ->assertExactJson(['message' => 'Unauthenticated.']);

        config(['keyring.registration.reveal_taken' => true]);

        $this->actingAs($user)->getJson(route('dashboard'))
            ->assertForbidden()
            ->assertJsonPath('message', 'Your email address is not verified.');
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
                'X-Forwarded-Prefix' => '/backend',
            ])
            ->getJson(route('security.edit', absolute: false))
            ->assertStatus(423)
            ->assertJsonPath('redirect', 'https://app.example.test/backend/confirm');
    }

    /**
     * The port comes with the forwarded host, as a frontend on
     * localhost:3000 sends it: no X-Forwarded-Port needed.
     */
    public function test_the_port_comes_from_the_forwarded_host()
    {
        $this->withServerVariables(['REMOTE_ADDR' => '127.0.0.1'])
            ->withHeaders([
                'X-Forwarded-For' => '203.0.113.9',
                'X-Forwarded-Host' => 'localhost:3000',
                'X-Forwarded-Proto' => 'http',
                'X-Forwarded-Prefix' => '/backend',
            ])
            ->getJson('/api/me')
            ->assertOk();

        $this->assertSame('http://localhost:3000/backend', request()->root());
        $this->assertSame('203.0.113.9', request()->ip());
    }

    /**
     * Laravel trusts only the four headers the frontend's proxy sets, so an
     * X-Forwarded-Port, even from the trusted proxy, is ignored.
     */
    public function test_x_forwarded_port_is_ignored_even_from_the_trusted_proxy()
    {
        $this->withServerVariables(['REMOTE_ADDR' => '127.0.0.1'])
            ->withHeaders([
                'X-Forwarded-Host' => 'app.example.test',
                'X-Forwarded-Proto' => 'https',
                'X-Forwarded-Port' => '8443',
                'X-Forwarded-Prefix' => '/backend',
            ])
            ->getJson('/api/me')
            ->assertOk();

        $this->assertSame('https://app.example.test/backend', request()->root());
        $this->assertSame(443, request()->getPort());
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
