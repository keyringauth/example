<?php

namespace Tests\Feature\Headless;

use App\Http\Middleware\TrustHosts;
use App\Support\Frontend;
use Illuminate\Contracts\Debug\ExceptionHandler;
use Illuminate\Foundation\Exceptions\Handler;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Testing\TestResponse;
use LogicException;
use Tests\TestCase;
use Throwable;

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

    public function test_the_frontends_server_reaching_laravel_by_its_address_is_answered()
    {
        // As a kit's server forwards /backend: to Laravel's own address,
        // with the browser's host in X-Forwarded-Host.
        $this->throughTheFrontend('app.example.test', 'http://127.0.0.1:8001')->assertOk();
        $this->throughTheFrontend('app.example.test', 'http://localhost:8001')->assertOk();
    }

    public function test_a_made_up_host_passed_on_to_laravels_address_is_refused()
    {
        $this->throughTheFrontend('evil.example', 'http://127.0.0.1:8001')->assertBadRequest();
    }

    public function test_the_forwarded_host_counts_only_from_a_trusted_proxy()
    {
        $this->throughTheFrontend('app.example.test', 'http://127.0.0.1:8001', peer: '203.0.113.5')->assertBadRequest();
    }

    /**
     * The refused X-Forwarded-Host is taken off the request, so the error
     * page and a terminate callback read '' rather than the made-up host,
     * and the next request is still answered.
     */
    public function test_a_refused_forwarded_host_is_not_read_back_after_the_refusal()
    {
        $seen = [];

        $handler = $this->app->make(ExceptionHandler::class);
        $this->assertInstanceOf(Handler::class, $handler);
        $handler->renderable(function (Throwable $e, Request $request) use (&$seen) {
            $seen['renderer'] = $request->getHost();
            $seen['url'] = url('/somewhere');
        });
        $this->app->terminating(function () use (&$seen) {
            $seen['terminating'] = request()->getHost();
        });

        $this->throughTheFrontend('evil.example', 'http://127.0.0.1:8001')->assertBadRequest();

        $this->assertSame('', $seen['renderer']);
        $this->assertSame('', $seen['terminating']);
        $this->assertStringNotContainsString('evil.example', $seen['url']);

        $this->throughTheFrontend('app.example.test', 'http://127.0.0.1:8001')->assertOk();
    }

    public function test_the_frontends_requests_are_answered_after_others()
    {
        // Symfony keeps the trusted hosts in static properties, which
        // outlive a request under Octane, as they do between these: the
        // next request's TrustProxies reads the Host header before the
        // host check runs.
        $this->getJson('/api/me')->assertOk();
        $this->throughTheFrontend('app.example.test', 'http://127.0.0.1:8001')->assertOk();
        $this->throughTheFrontend('evil.example', 'http://127.0.0.1:8001')->assertBadRequest();
        $this->throughTheFrontend('app.example.test', 'http://127.0.0.1:8001')->assertOk();
    }

    public function test_a_frontend_url_without_a_host_throws()
    {
        config(['app.frontend_url' => 'app.example.test']);

        $this->expectException(LogicException::class);
        $this->expectExceptionMessage('FRONTEND_URL');

        Frontend::trustedHosts();
    }

    private function throughTheFrontend(string $host, string $laravel = '', string $peer = '127.0.0.1'): TestResponse
    {
        return $this->withServerVariables(['REMOTE_ADDR' => $peer])
            ->withHeaders([
                'X-Forwarded-For' => '203.0.113.9',
                'X-Forwarded-Host' => $host,
                'X-Forwarded-Proto' => 'https',
                'X-Forwarded-Prefix' => '/backend',
            ])
            ->getJson($laravel.'/api/me');
    }
}
