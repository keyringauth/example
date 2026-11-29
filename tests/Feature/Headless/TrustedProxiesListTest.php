<?php

namespace Tests\Feature\Headless;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/**
 * TRUSTED_PROXIES as someone might well write it, with spaces around the
 * commas and an empty entry: each address is trimmed, and the empty one
 * trusts nothing.
 */
class TrustedProxiesListTest extends TestCase
{
    use RefreshDatabase;
    use RunsHeadless {
        RunsHeadless::setUp as headlessSetUp;
    }

    protected function setUp(): void
    {
        $this->headlessEnv['TRUSTED_PROXIES'] = ' 198.51.100.20 , , 127.0.0.1 ';

        $this->headlessSetUp();
    }

    public function test_each_listed_proxy_is_trusted_with_the_spaces_around_it_trimmed()
    {
        $this->forwardedFrom('198.51.100.20')->assertOk();
        $this->assertSame('203.0.113.9', request()->ip());
    }

    public function test_the_last_listed_proxy_is_trusted_too()
    {
        $this->forwardedFrom('127.0.0.1')->assertOk();
        $this->assertSame('203.0.113.9', request()->ip());
    }

    public function test_an_address_that_isnt_listed_is_not_trusted()
    {
        $this->forwardedFrom('::1')->assertOk();
        $this->assertSame('::1', request()->ip());
    }

    private function forwardedFrom(string $address): TestResponse
    {
        return $this->withServerVariables(['REMOTE_ADDR' => $address])
            ->withHeaders(['X-Forwarded-For' => '203.0.113.9'])
            ->getJson('/api/me');
    }
}
