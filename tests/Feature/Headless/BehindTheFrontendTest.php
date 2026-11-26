<?php

namespace Tests\Feature\Headless;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Keyring\Models\Device;
use Tests\TestCase;

/**
 * Requests as the frontend's server passes them on: from 127.0.0.1, with
 * /backend stripped and the browser's host, scheme and address forwarded.
 * Laravel trusts a proxy on loopback in headless mode, and nothing else.
 *
 * Each test makes one forwarded request: the URL generator keeps the root
 * of the first request it saw under X-Forwarded-Prefix for the next ones in
 * the same test, which a real server never does.
 */
class BehindTheFrontendTest extends TestCase
{
    use RefreshDatabase, RunsHeadless;

    /**
     * An emailed "this wasn't me" link, opened on the frontend at its
     * address, whose page loads it from Laravel through /backend.
     */
    public function test_a_signed_emailed_link_passed_on_by_the_frontend_is_valid()
    {
        $link = $this->reportLink();

        $this->assertStringStartsWith('https://app.example.test/devices/', $link);

        $this->throughTheFrontend($this->pathOf($link))
            ->assertOk()
            ->assertJsonPath('page', 'device-report')
            ->assertJsonPath('props.device', fn (string $device) => $device !== '');
    }

    public function test_a_signed_emailed_link_with_a_bad_signature_is_refused()
    {
        $link = $this->reportLink();

        $this->throughTheFrontend(preg_replace('/signature=[0-9a-f]+/', 'signature='.str_repeat('0', 64), $this->pathOf($link)))
            ->assertForbidden();
    }

    /**
     * The address that made the request is the browser's, as the proxy saw
     * it, so Keyring's rate limits and risk signals count the user's own.
     */
    public function test_a_proxy_on_loopback_is_trusted()
    {
        $this->throughTheFrontend('/api/me', from: '127.0.0.1')->assertOk();

        $this->assertSame('203.0.113.9', request()->ip());
        $this->assertSame('https://app.example.test/backend', request()->root());
    }

    public function test_a_proxy_on_ipv6_loopback_is_trusted()
    {
        $this->throughTheFrontend('/api/me', from: '::1')->assertOk();

        $this->assertSame('203.0.113.9', request()->ip());
    }

    /**
     * Anyone else who reaches Laravel can't say where a request came from:
     * their own address is the one that counts.
     */
    public function test_any_other_address_is_not_trusted()
    {
        $this->throughTheFrontend('/api/me', from: '198.51.100.20')->assertOk();

        $this->assertSame('198.51.100.20', request()->ip());
        $this->assertSame(rtrim(config('app.url'), '/'), request()->root());
    }

    /**
     * A link's path and query, which the frontend's page sends on to
     * Laravel as they are.
     */
    private function pathOf(string $url): string
    {
        return parse_url($url, PHP_URL_PATH).'?'.parse_url($url, PHP_URL_QUERY);
    }

    private function reportLink(): string
    {
        // Signing in is what makes a device.
        $user = User::factory()->create();
        $this->postJson(route('login.store'), ['email' => $user->email, 'password' => 'password'])->assertOk();
        $this->postJson(route('logout'))->assertNoContent();

        return Device::query()->sole()->revokeUrl();
    }

    private function throughTheFrontend(string $path, string $from = '127.0.0.1'): TestResponse
    {
        return $this->withServerVariables(['REMOTE_ADDR' => $from])
            ->withHeaders([
                'X-Forwarded-For' => '203.0.113.9',
                'X-Forwarded-Host' => 'app.example.test',
                'X-Forwarded-Proto' => 'https',
                'X-Forwarded-Port' => '443',
                'X-Forwarded-Prefix' => '/backend',
            ])
            ->getJson($path);
    }
}
