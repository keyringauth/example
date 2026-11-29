<?php

namespace Tests\Feature\Demo;

use App\Demo\DemoLocator;
use App\Models\User;
use Database\Seeders\Demo\DemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\Fluent\AssertableJson;
use Tests\Feature\Headless\RunsHeadless;
use Tests\TestCase;

/**
 * What the demo adds to the app's pages and /api/me, as a headless
 * frontend gets them, and the location picker answering JSON.
 */
class DemoHeadlessTest extends TestCase
{
    use RefreshDatabase, RunsHeadless;

    public function test_the_welcome_page_has_the_demo_accounts()
    {
        $this->getJson(route('home'))
            ->assertOk()
            ->assertJson(fn (AssertableJson $json) => $json
                ->where('page', 'welcome')
                ->has('props.demoAccounts', fn (AssertableJson $accounts) => $accounts
                    ->where('password', 'password')
                    ->where('totpSecret', DemoSeeder::TOTP_SECRET)
                    ->where('recoveryCode', DemoSeeder::RECOVERY_CODES[0])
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

    public function test_api_me_has_the_demo_locations()
    {
        $this->getJson(route('api.me'))->assertOk()->assertJsonPath('demoLocation', null);

        config(['keyring.devices.locator' => DemoLocator::class]);

        $this->withCredentials()
            ->withCookie(DemoLocator::COOKIE, 'tokyo')
            ->getJson(route('api.me'))
            ->assertJsonPath('demoLocation.current', 'tokyo')
            ->assertJsonPath('demoLocation.places.tokyo', ['city' => 'Tokyo', 'country' => 'JP']);
    }

    public function test_the_location_picker_answers_204_with_the_cookie()
    {
        config(['keyring.devices.locator' => DemoLocator::class]);

        $this->postJson(route('demo-location'), ['place' => 'tokyo'])
            ->assertNoContent()
            ->assertCookie(DemoLocator::COOKIE, 'tokyo');

        $this->postJson(route('demo-location'), ['place' => 'atlantis'])
            ->assertUnprocessable();
    }

    public function test_the_location_picker_is_a_404_without_the_demo_locator()
    {
        $this->postJson(route('demo-location'), ['place' => 'tokyo'])->assertNotFound();
    }
}
