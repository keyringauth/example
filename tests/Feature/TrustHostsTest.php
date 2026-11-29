<?php

namespace Tests\Feature;

use App\Http\Middleware\TrustHosts;
use App\Support\Frontend;
use Illuminate\Contracts\Debug\ExceptionHandler;
use Illuminate\Foundation\Exceptions\Handler;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use LogicException;
use Tests\TestCase;
use Throwable;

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

    public function test_the_app_still_answers_at_its_own_host_after_refusing_one()
    {
        // Symfony keeps the trusted hosts in static properties, which
        // outlive a request under Octane, as they do between these.
        $host = parse_url(config('app.url'), PHP_URL_HOST);

        $this->get('https://evil.example/login')->assertBadRequest();
        $this->get("https://{$host}/login")->assertOk();
        $this->get('https://evil.example/login')->assertBadRequest();
    }

    /**
     * Symfony's trusted hosts are cleared once the host check is done, for
     * Octane, but the refused host is taken off the request first, so the
     * error page and anything run after the response, such as a request
     * logger, read '' as in stock Laravel, never the made-up host.
     */
    public function test_a_refused_host_is_not_read_back_after_the_refusal()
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

        $this->withServerVariables(['SERVER_NAME' => 'evil.example'])
            ->get('https://evil.example/login')
            ->assertBadRequest();

        $this->assertSame('', $seen['renderer']);
        $this->assertSame('', $seen['terminating']);
        $this->assertStringNotContainsString('evil.example', $seen['url']);
    }

    public function test_the_health_check_answers_at_any_host()
    {
        // A load balancer calls it by the server's address.
        $this->get('http://10.0.0.5/up')->assertOk();
        $this->get('http://10.0.0.5/login')->assertBadRequest();
    }

    public function test_an_app_url_without_a_host_throws_rather_than_trusting_every_host()
    {
        foreach (['', 'example.com', '/'] as $url) {
            config(['app.url' => $url]);

            try {
                Frontend::trustedHosts();

                $this->fail("APP_URL={$url} was accepted.");
            } catch (LogicException $e) {
                $this->assertStringContainsString('APP_URL', $e->getMessage());
            }
        }
    }

    public function test_a_request_is_refused_when_app_url_has_no_host()
    {
        config(['app.url' => 'example.com']);

        $this->withoutExceptionHandling();
        $this->expectException(LogicException::class);

        $this->get('https://example.com/login');
    }
}
