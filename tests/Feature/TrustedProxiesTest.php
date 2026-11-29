<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * The Inertia app trusts no proxy unless TRUSTED_PROXIES names one: not
 * even one on loopback, which headless mode trusts by default.
 */
class TrustedProxiesTest extends TestCase
{
    use RefreshDatabase;

    public function test_inertia_mode_trusts_no_proxy_by_default()
    {
        $this->assertNull(config('app.trusted_proxies'));

        $this->withServerVariables(['REMOTE_ADDR' => '127.0.0.1'])
            ->withHeaders([
                'X-Forwarded-For' => '203.0.113.9',
                'X-Forwarded-Host' => 'app.example.test',
                'X-Forwarded-Proto' => 'https',
                'X-Forwarded-Prefix' => '/backend',
            ])
            ->get(route('home'))
            ->assertOk();

        $this->assertSame('127.0.0.1', request()->ip());
        $this->assertSame(rtrim(config('app.url'), '/'), request()->root());
    }
}
