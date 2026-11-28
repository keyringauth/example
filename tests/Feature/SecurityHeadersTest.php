<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * The app's own pages get Keyring's security headers, as Keyring's pages
 * and the headless kits' do: no other site may frame them.
 */
class SecurityHeadersTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_apps_own_pages_may_not_be_framed()
    {
        $this->get(route('home'))
            ->assertOk()
            ->assertHeader('X-Frame-Options', 'DENY')
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('Referrer-Policy', 'same-origin')
            ->assertHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups')
            // Never cached, which also keeps them out of the back/forward cache.
            ->assertHeader('Cache-Control', 'no-store, private');
    }

    public function test_keyrings_pages_still_get_them()
    {
        $this->get(route('login'))
            ->assertOk()
            ->assertHeader('X-Frame-Options', 'DENY')
            ->assertHeader('Cache-Control', 'no-store, private');
    }
}
