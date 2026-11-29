<?php

namespace App\Demo\Console;

use App\Models\User;
use Database\Seeders\Demo\DemoSeeder;
use Illuminate\Console\Command;

class ResetDemoAccounts extends Command
{
    protected $signature = 'example:reset';

    protected $description = 'Put the two demo accounts back the way they started';

    public function handle(): void
    {
        // Deleting a user removes their Keyring data too (sign-in methods,
        // devices, sessions, pending email changes).
        User::query()->whereIn('email', ['demo@keyring.test', '2fa@keyring.test'])->get()->each->delete();

        $this->call('db:seed', ['--class' => DemoSeeder::class]);
    }
}
