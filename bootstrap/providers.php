<?php

use App\Demo\DemoServiceProvider; // @monorepo-only
use App\Providers\AppServiceProvider;
use App\Providers\KeyringServiceProvider;

return [
    AppServiceProvider::class,
    KeyringServiceProvider::class,
    DemoServiceProvider::class, // @monorepo-only
];
