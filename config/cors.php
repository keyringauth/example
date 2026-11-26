<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Cross-Origin Resource Sharing (CORS)
    |--------------------------------------------------------------------------
    |
    | None. Every route here is a web route with the session, and the only
    | frontends are on Laravel's own origin: the Inertia app, or a headless
    | kit that passes /backend/* on to Laravel. So no other origin may read
    | an answer. Laravel's default would send "Access-Control-Allow-Origin: *"
    | for api/*, which includes GET /api/me.
    |
    | A frontend on another origin would need its exact origin listed here,
    | with supports_credentials: see Keyring's docs/headless.md, "CORS".
    |
    */

    'paths' => [],

    'allowed_methods' => [],

    'allowed_origins' => [],

    'allowed_origins_patterns' => [],

    'allowed_headers' => [],

    'exposed_headers' => [],

    'max_age' => 0,

    'supports_credentials' => false,

];
