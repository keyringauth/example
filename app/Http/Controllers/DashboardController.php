<?php

namespace App\Http\Controllers;

use App\Demo\DemoProps; // @monorepo-only
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(): Response
    {
        $page = Inertia::render('dashboard');
        $page->with('demoSettings', DemoProps::settings()); // @monorepo-only

        return $page;
    }
}
