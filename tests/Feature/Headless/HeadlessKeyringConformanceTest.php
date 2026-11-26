<?php

namespace Tests\Feature\Headless;

use Tests\Feature\KeyringConformanceTest;

/**
 * Keyring's own checks again, with the app set up for a headless frontend.
 */
class HeadlessKeyringConformanceTest extends KeyringConformanceTest
{
    use RunsHeadless {
        RunsHeadless::setUp as headlessSetUp;
        RunsHeadless::tearDown as headlessTearDown;
    }

    protected function setUp(): void
    {
        $this->headlessSetUp();
    }

    protected function tearDown(): void
    {
        $this->headlessTearDown();
    }

    public function test_the_checks_run_headless()
    {
        $this->assertSame('headless', config('app.frontend'));
        $this->assertFalse(config('keyring.pages'));
    }
}
