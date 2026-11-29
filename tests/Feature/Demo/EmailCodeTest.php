<?php

namespace Tests\Feature\Demo;

use App\Models\User;
use App\Notifications\Keyring\VerificationCode;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;
use Keyring\Enums\Assurance;
use Keyring\Models\Authenticator;
use Keyring\Sessions\SessionAssurance;
use Tests\TestCase;

/**
 * Emailed codes, which only the demo registers (KeyringServiceProvider), to
 * show what they are: a step at sign in, not a second factor.
 */
class EmailCodeTest extends TestCase
{
    use RefreshDatabase;

    /**
     * An emailed code is asked for after the password when it's all the
     * account has, and leaves the session at AAL1: it's a step, not a
     * second factor, so the user is still sent to add one.
     */
    public function test_an_emailed_code_is_a_sign_in_step_that_leaves_the_session_at_aal1()
    {
        Notification::fake();
        $user = User::factory()->create();
        Authenticator::factory()->emailCode()->for($user, 'authenticatable')->create();

        $this->post(route('login.store'), ['email' => $user->email, 'password' => 'password'])
            ->assertRedirect(route('keyring.login.challenge', absolute: false));

        $this->post(route('keyring.login.send', 'email-code'));

        $code = null;
        Notification::assertSentTo($user, VerificationCode::class, function (VerificationCode $notification) use (&$code) {
            $code = $notification->code;

            return true;
        });

        $this->post(route('keyring.login.verify', 'email-code'), ['code' => $code])
            ->assertRedirect(route('dashboard', absolute: false));

        $this->assertAuthenticatedAs($user);
        $this->assertSame(Assurance::AAL1, app(SessionAssurance::class)->level());

        $this->get(route('dashboard'))->assertRedirect(route('security.edit', absolute: false));
    }

    public function test_an_emailed_code_is_not_the_second_factor_everyone_needs()
    {
        $user = User::factory()->create();
        $emailCode = Authenticator::factory()->emailCode()->for($user, 'authenticatable')->create();

        $this->actingAs($user)->get(route('dashboard'))
            ->assertRedirect(route('security.edit', absolute: false));

        // Getting in takes what the account has: the password and a code.
        $this->actingAs($user)->verifiedWith($emailCode)
            ->get(route('security.edit'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('hasSecondFactor', false));
    }
}
