<?php

namespace Tests\Feature\Headless;

use App\Support\Frontend;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Middleware\TrustHosts;
use Illuminate\Http\Request;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/**
 * Headless, Laravel answers for APP_URL's host and FRONTEND_URL's: the
 * host the frontend's server passes on in X-Forwarded-Host, and nothing
 * else. Laravel skips the check in the PHP tests, so these turn it on.
 */
class TrustHostsTest extends TestCase
{
    use RefreshDatabase, RunsHeadless {
        RunsHeadless::setUp as headlessSetUp;
        RunsHeadless::tearDown as headlessTearDown;
    }

    protected function setUp(): void
    {
        $this->headlessSetUp();

        $this->app->bind(TrustHosts::class, fn ($app) => new class($app) extends TrustHosts
        {
            protected function shouldSpecifyTrustedHosts()
            {
                return true;
            }
        });
    }

    protected function tearDown(): void
    {
        // Symfony keeps the trusted hosts for every request after.
        Request::setTrustedHosts([]);

        $this->headlessTearDown();
    }

    public function test_app_url_and_the_frontends_host_are_trusted()
    {
        $this->assertContains('^app\.example\.test$', Frontend::trustedHosts());
        $this->assertContains('^'.preg_quote((string) parse_url(config('app.url'), PHP_URL_HOST)).'$', Frontend::trustedHosts());
    }

    public function test_the_frontends_host_passed_on_by_its_server_is_answered()
    {
        $this->throughTheFrontend('app.example.test')->assertOk();
    }

    public function test_a_made_up_host_passed_on_by_the_frontends_server_is_refused()
    {
        $this->throughTheFrontend('evil.example')->assertBadRequest();
    }

    private function throughTheFrontend(string $host): TestResponse
    {
        return $this->withServerVariables(['REMOTE_ADDR' => '127.0.0.1'])
            ->withHeaders([
                'X-Forwarded-For' => '203.0.113.9',
                'X-Forwarded-Host' => $host,
                'X-Forwarded-Proto' => 'https',
                'X-Forwarded-Prefix' => '/backend',
            ])
            ->getJson('/api/me');
    }
}
