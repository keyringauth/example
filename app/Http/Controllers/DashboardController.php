<?php

namespace App\Http\Controllers;

use App\Demo\DemoProps; // @monorepo-only
use App\Http\Responses\PageResponse;

class DashboardController extends Controller
{
    public function __invoke(): PageResponse
    {
        $page = new PageResponse('dashboard');
        $page = $page->with('demoSettings', DemoProps::settings()); // @monorepo-only

        return $page;
    }
}
