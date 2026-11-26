<?php

namespace App\Demo\Console;

use App\Demo\DemoStateController;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\URL;

class PrintDemoLinks extends Command
{
    protected $signature = 'example:links {--base= : Where the app is reached, if not APP_URL} {--hours=24 : How long the links work}';

    protected $description = 'Print signed links straight into each state of the app, like halfway through a sign in';

    public function handle(): void
    {
        abort_unless(app()->isLocal(), 1, 'The links only work with APP_ENV=local.');

        $base = rtrim($this->option('base') ?: config('app.url'), '/');
        $until = now()->addHours((int) $this->option('hours'));

        foreach (DemoStateController::STATES as $state => $about) {
            $this->line("<info>{$about}</info>");
            $this->line($base.URL::temporarySignedRoute('demo.state', $until, ['state' => $state], absolute: false));
            $this->newLine();
        }

        $this->comment("The links work until {$until->toDayDateTimeString()} UTC. Each one signs the browser out first.");
    }
}
