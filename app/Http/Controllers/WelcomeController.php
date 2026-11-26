<?php

namespace App\Http\Controllers;

use App\Demo\DemoProps; // @monorepo-only
use Inertia\Inertia;
use Inertia\Response;

class WelcomeController extends Controller
{
    public function __invoke(): Response
    {
        return Inertia::render('welcome', [
            'demoAccounts' => DemoProps::accounts(), // @monorepo-only
        ]);
    }
}
