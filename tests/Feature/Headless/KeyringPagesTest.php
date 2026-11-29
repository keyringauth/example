<?php

namespace Tests\Feature\Headless;

use App\Models\User;
use Closure;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\URL;
use Keyring\Changes\EmailChanges;
use Keyring\Enums\Assurance;
use Keyring\Models\Device;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * Every one of Keyring's pages, in headless mode ('pages' => false): a JSON
 * request gets the page's name and props, and anything else a 404.
 */
class KeyringPagesTest extends TestCase
{
    use RefreshDatabase, RunsHeadless;

    /**
     * Every page Keyring renders, by the name it answers with.
     */
    private const array PAGES = [
        'login', 'register', 'forgot-password', 'reset-password', 'verify-email',
        'email-verification', 'email-change', 'device-report', 'challenge', 'confirm',
    ];

    /**
     * How to reach each page: the state it needs, then its URL.
     *
     * @return array<string, array{string, Closure(self): string}>
     */
    public static function pages(): array
    {
        return [
            'login' => ['login', fn () => route('login')],
            'register' => ['register', fn () => route('register')],
            'forgot-password' => ['forgot-password', fn () => route('password.request')],
            'reset-password' => ['reset-password', fn () => route('password.reset', ['token' => 'the-token', 'email' => 'taylor@example.com'])],
            // Only an app that says when an address is taken signs in an
            // unverified user (KEYRING_REVEAL_TAKEN), so only it has these.
            'verify-email' => ['verify-email', function (self $test) {
                config(['keyring.registration.reveal_taken' => true]);
                $test->actingAs(User::factory()->unverified()->create());

                return route('verification.notice');
            }],
            'email-verification' => ['email-verification', function (self $test) {
                config(['keyring.registration.reveal_taken' => true]);
                $test->actingAs($user = User::factory()->unverified()->create());

                return URL::temporarySignedRoute('verification.verify', now()->addHour(), ['id' => $user->id, 'hash' => sha1($user->email)], absolute: false);
            }],
            'email-change' => ['email-change', function (self $test) {
                Notification::fake();
                $user = User::factory()->withSecondFactor()->create();

                $test->actingAs($user)->withAssurance(Assurance::AAL2)
                    ->postJson(route('keyring.email.store'), ['email' => 'new@example.com'])
                    ->assertOk();

                $change = app(EmailChanges::class)->pending($user);

                return route('keyring.email.confirm', ['change' => $change->getKey(), 'token' => 'the-token']);
            }],
            'device-report' => ['device-report', function (self $test) {
                // Signing in is what makes a device.
                $user = User::factory()->create();
                $test->postJson(route('login.store'), ['email' => $user->email, 'password' => 'password'])->assertOk();
                $test->postJson(route('logout'))->assertNoContent();

                return Device::query()->sole()->revokeUrl();
            }],
            'challenge' => ['challenge', function (self $test) {
                $user = User::factory()->withSecondFactor()->create();
                $test->postJson(route('login.store'), ['email' => $user->email, 'password' => 'password'])->assertStatus(202);

                return route('keyring.login.challenge');
            }],
            'confirm' => ['confirm', function (self $test) {
                $test->actingAs(User::factory()->withSecondFactor()->create());

                return route('keyring.confirm.challenge');
            }],
        ];
    }

    public function test_every_page_is_covered()
    {
        $this->assertEqualsCanonicalizing(self::PAGES, array_column(self::pages(), 0));
    }

    /**
     * @param  Closure(self): string  $url
     */
    #[DataProvider('pages')]
    public function test_the_page_answers_json_and_nothing_else(string $page, Closure $url)
    {
        $url = $url($this);

        $this->getJson($url)
            ->assertOk()
            ->assertExactJsonStructure(['page', 'props'])
            ->assertJsonPath('page', $page)
            ->assertHeader('Cache-Control', 'no-store, private');

        // The props are always an object, even when there are none.
        $this->assertStringContainsString('"props":{', $this->getJson($url)->getContent());

        $this->get($url)->assertNotFound();
    }
}
