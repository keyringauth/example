<?php

namespace Tests\Feature\Headless;

use RuntimeException;
use Tests\TestCase;

/**
 * The headless env is set before the app boots, so it has to be put back
 * even when booting fails and PHPUnit never calls tearDown().
 */
class RunsHeadlessTest extends TestCase
{
    public function test_the_env_is_put_back_when_the_app_fails_to_boot()
    {
        $before = getenv('APP_FRONTEND');

        $case = new class('boot') extends TestCase
        {
            use RunsHeadless;

            protected function refreshApplication(): void
            {
                throw new RuntimeException('The app failed to boot.');
            }

            public function boot(): void
            {
                $this->setUp();
            }
        };

        try {
            $case->boot();
            $this->fail('Booting should have failed.');
        } catch (RuntimeException $e) {
            $this->assertSame('The app failed to boot.', $e->getMessage());
        }

        $this->assertSame($before, getenv('APP_FRONTEND'));
        $this->assertSame($before === false ? null : $before, $_ENV['APP_FRONTEND'] ?? null);
        $this->assertSame('inertia', config('app.frontend'));
    }
}
