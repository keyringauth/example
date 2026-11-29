<?php

declare(strict_types=1);

namespace App\Support;

use Illuminate\Http\Request;

/**
 * Who builds the pages: the Inertia app Laravel serves, or a headless
 * frontend that calls Laravel with fetch (APP_FRONTEND, config/app.php).
 */
final class Frontend
{
    public static function headless(): bool
    {
        return config('app.frontend') === 'headless';
    }

    /**
     * A request that wants JSON rather than a page: fetch() from a headless
     * frontend, but not an Inertia visit, which sends X-Requested-With too.
     * The same test Keyring makes for its own answers.
     */
    public static function wantsJson(Request $request): bool
    {
        return $request->expectsJson() && ! $request->hasHeader('X-Inertia');
    }
}
