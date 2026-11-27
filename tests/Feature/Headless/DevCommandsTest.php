<?php

namespace Tests\Feature\Headless;

use Illuminate\Foundation\DevCommands;
use Tests\TestCase;

/**
 * `composer dev` in a headless kit: the frontend's proxy passes /backend on
 * to one port, so Laravel's server takes that port or stops, rather than
 * moving to the next free one when something else has it.
 */
class DevCommandsTest extends TestCase
{
    use RunsHeadless;

    public function test_the_server_never_moves_to_another_port()
    {
        $server = collect(DevCommands::commands())->firstWhere('name', 'server');

        $this->assertSame('php artisan serve --tries=0', $server['command'] ?? null);
    }
}
