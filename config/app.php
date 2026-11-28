<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Application Name
    |--------------------------------------------------------------------------
    |
    | This value is the name of your application, which will be used when the
    | framework needs to place the application's name in a notification or
    | other UI elements where an application name needs to be displayed.
    |
    */

    'name' => env('APP_NAME', 'Laravel'),

    /*
    |--------------------------------------------------------------------------
    | Application Environment
    |--------------------------------------------------------------------------
    |
    | This value determines the "environment" your application is currently
    | running in. This may determine how you prefer to configure various
    | services the application utilizes. Set this in your ".env" file.
    |
    */

    'env' => env('APP_ENV', 'production'),

    /*
    |--------------------------------------------------------------------------
    | Application Debug Mode
    |--------------------------------------------------------------------------
    |
    | When your application is in debug mode, detailed error messages with
    | stack traces will be shown on every error that occurs within your
    | application. If disabled, a simple generic error page is shown.
    |
    */

    'debug' => (bool) env('APP_DEBUG', false),

    /*
    |--------------------------------------------------------------------------
    | Application URL
    |--------------------------------------------------------------------------
    |
    | This URL is used by the console to properly generate URLs when using
    | the Artisan command line tool. You should set this to the root of
    | the application so that it's available within Artisan commands.
    |
    */

    'url' => env('APP_URL', 'http://localhost'),

    /*
    |--------------------------------------------------------------------------
    | Application Timezone
    |--------------------------------------------------------------------------
    |
    | Here you may specify the default timezone for your application, which
    | will be used by the PHP date and date-time functions. The timezone
    | is set to "UTC" by default as it is suitable for most use cases.
    |
    */

    'timezone' => 'UTC',

    /*
    |--------------------------------------------------------------------------
    | Frontend
    |--------------------------------------------------------------------------
    |
    | Who builds the pages. "inertia" (the default) is the React app in
    | resources/js, served by Laravel. "headless" is a frontend Laravel
    | doesn't serve, such as the TanStack Start or Nuxt kit, on one origin:
    | its server passes everything under a prefix such as /backend on to
    | Laravel. Laravel then renders no pages: a page request that isn't JSON
    | gets a 404, and Keyring sends users to the frontend's own pages. See
    | docs/headless-api.md.
    |
    | "frontend_url" is where the frontend's pages are, which on one origin
    | is APP_URL itself. Unset or empty, it's APP_URL. It may have a path,
    | such as https://example.com/app, when the frontend's pages are there.
    |
    */

    'frontend' => env('APP_FRONTEND') ?: 'inertia',

    'frontend_url' => rtrim((string) (env('FRONTEND_URL') ?: env('APP_URL', 'http://localhost')), '/'),

    /*
    |--------------------------------------------------------------------------
    | Trusted Proxies
    |--------------------------------------------------------------------------
    |
    | A proxy in front of the app, like `tailscale serve` or a load balancer,
    | is only believed about the visitor's address and HTTPS when it's listed
    | here: comma-separated addresses (spaces around them are fine), or *
    | for any.
    |
    | A headless frontend's server is that proxy, and trusting it is how
    | Laravel learns the browser's address and the frontend's host, scheme
    | and prefix (X-Forwarded-For, -Host, -Proto, -Prefix), which are the only
    | headers it's believed about (AppServiceProvider): the port has to come
    | in -Host, as in localhost:3000. -Prefix is believed in headless mode
    | only, and only when it's a plain path such as /backend
    | (IgnoreInvalidForwardedPrefix). Unset or empty, headless mode trusts a
    | proxy on this machine (127.0.0.1 and ::1), so anything on loopback that
    | forwards requests to Laravel is trusted, and Inertia mode trusts none.
    | That default is for the frontend's server reaching Laravel on the same
    | host, so keep Laravel's port reachable by it alone, or pin this.
    | The proxy must set X-Forwarded-For itself, never pass on the browser's.
    |
    */

    'trusted_proxies' => env('TRUSTED_PROXIES') ?: (env('APP_FRONTEND') === 'headless' ? '127.0.0.1,::1' : null),

    /*
    |--------------------------------------------------------------------------
    | Application Locale Configuration
    |--------------------------------------------------------------------------
    |
    | The application locale determines the default locale that will be used
    | by Laravel's translation / localization methods. This option can be
    | set to any locale for which you plan to have translation strings.
    |
    */

    'locale' => env('APP_LOCALE', 'en'),

    'fallback_locale' => env('APP_FALLBACK_LOCALE', 'en'),

    'faker_locale' => env('APP_FAKER_LOCALE', 'en_US'),

    /*
    |--------------------------------------------------------------------------
    | Encryption Key
    |--------------------------------------------------------------------------
    |
    | This key is utilized by Laravel's encryption services and should be set
    | to a random, 32 character string to ensure that all encrypted values
    | are secure. You should do this prior to deploying the application.
    |
    */

    'cipher' => 'AES-256-CBC',

    'key' => env('APP_KEY'),

    'previous_keys' => [
        ...array_filter(
            explode(',', (string) env('APP_PREVIOUS_KEYS', '')),
        ),
    ],

    /*
    |--------------------------------------------------------------------------
    | Maintenance Mode Driver
    |--------------------------------------------------------------------------
    |
    | These configuration options determine the driver used to determine and
    | manage Laravel's "maintenance mode" status. The "cache" driver will
    | allow maintenance mode to be controlled across multiple machines.
    |
    | Supported drivers: "file", "cache", "array"
    |
    */

    'maintenance' => [
        'driver' => env('APP_MAINTENANCE_DRIVER', 'file'),
        'store' => env('APP_MAINTENANCE_STORE', 'database'),
    ],

];
