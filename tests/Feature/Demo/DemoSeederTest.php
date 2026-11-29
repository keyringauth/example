<?php

namespace Tests\Feature\Demo;

use App\Models\User;
use App\Notifications\Keyring\EmailChangeNotice;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class DemoSeederTest extends TestCase
{
    use RefreshDatabase;

    /**
     * `php artisan db:seed` makes the demo accounts here, in place of
     * DatabaseSeeder's test user.
     */
    public function test_seeding_makes_the_demo_accounts()
    {
        $this->seed();

        $this->assertEqualsCanonicalizing(['demo@keyring.test', '2fa@keyring.test'], User::query()->pluck('email')->all());
    }

    public function test_the_two_factor_demo_account_is_seeded_with_an_established_second_factor()
    {
        Notification::fake();
        $this->seed();

        $user = User::query()->where('email', '2fa@keyring.test')->sole();
        $totp = $user->authenticators()->where('factor', 'totp')->sole();

        $this->actingAs($user)->verifiedWith($totp)
            ->post(route('keyring.email.store'), ['email' => 'new@example.com'])
            ->assertSessionHas('status', 'email-change-requested');

        Notification::assertSentOnDemand(EmailChangeNotice::class, fn (EmailChangeNotice $notice) => $notice->confirmUrl === null);
    }
}
