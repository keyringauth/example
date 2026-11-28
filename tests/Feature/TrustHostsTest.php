<?php

namespace Tests\Feature;

use App\Support\Frontend;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Middleware\TrustHosts;
use Illuminate\Http\Request;
use Tests\TestCase;

/**
 * Laravel answers for APP_URL's host only (bootstrap/app.php), so a Host
 * header someone made up never reaches a link url() builds. Laravel skips
 * the check in the PHP tests, so these turn it on.
 */
class TrustHostsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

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

        parent::tearDown();
    }

    public function test_only_app_urls_host_is_trusted_in_inertia_mode()
    {
        config(['app.url' => 'https://example.com', 'app.frontend_url' => 'https://elsewhere.example']);

        $this->assertSame(['^example\.com$'], Frontend::trustedHosts());
    }

    public function test_the_app_answers_at_its_own_host()
    {
        $host = parse_url(config('app.url'), PHP_URL_HOST);

        $this->get("https://{$host}/login")->assertOk();
    }

    public function test_a_made_up_host_is_refused()
    {
        $this->get('https://evil.example/login')->assertBadRequest();
        $this->get('https://sub.'.parse_url(config('app.url'), PHP_URL_HOST).'/login')->assertBadRequest();
    }
}
