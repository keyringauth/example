<?php

namespace Tests\Feature;

use App\Providers\AppServiceProvider;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/**
 * The Inertia app behind a trusted load balancer believes it about the
 * visitor's address, host and scheme, but never about a prefix: there's
 * none to send, and a load balancer that passes the browser's
 * X-Forwarded-Prefix on would otherwise put whatever it says in front of
 * every URL, as in https://app.example.evil.example/....
 */
class ForwardedPrefixTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        // As TRUSTED_PROXIES=127.0.0.1 would, before the app booted.
        config(['app.trusted_proxies' => '127.0.0.1']);
        $this->app->getProvider(AppServiceProvider::class)?->boot();
    }

    public function test_the_load_balancer_is_believed_about_the_host_and_scheme_but_not_a_prefix()
    {
        $this->throughTheLoadBalancer('/backend')->assertOk();

        $this->assertSame('203.0.113.9', request()->ip());
        $this->assertSame('https://app.example.test', request()->root());
    }

    public function test_a_forwarded_prefix_is_ignored()
    {
        $this->throughTheLoadBalancer('.evil.example')->assertOk();

        $this->assertSame('https://app.example.test', request()->root());
        $this->assertSame('https://app.example.test/login', url('/login'));
    }

    private function throughTheLoadBalancer(string $prefix): TestResponse
    {
        return $this->withServerVariables(['REMOTE_ADDR' => '127.0.0.1'])
            ->withHeaders([
                'X-Forwarded-For' => '203.0.113.9',
                'X-Forwarded-Host' => 'app.example.test',
                'X-Forwarded-Proto' => 'https',
                'X-Forwarded-Prefix' => $prefix,
            ])
            ->get(route('home', absolute: false));
    }
}
