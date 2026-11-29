<?php

namespace App\Http\Controllers;

use App\Demo\DemoProps; // @monorepo-only
use App\Http\Responses\PageResponse;

class WelcomeController extends Controller
{
    public function __invoke(): PageResponse
    {
        $page = new PageResponse('welcome');
        $page = $page->with('demoAccounts', DemoProps::accounts()); // @monorepo-only

        return $page;
    }
}
