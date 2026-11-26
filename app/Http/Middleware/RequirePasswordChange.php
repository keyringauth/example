<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Keyring\Http\Middleware\RequirePasswordChange as KeyringRequirePasswordChange;

/**
 * Keyring's password hold, which it adds to the web group, letting
 * GET /api/me through as well. While a user has to choose a new password,
 * every route but the password change page answers 403 "change-password",
 * and that page is let through by its path. A headless frontend's page
 * calls /api/me too, for its layout, so it has to be let through.
 * It only answers what the security page's own Inertia response shares.
 *
 * Keyring has no "password_change_except" to list it in, as it does for
 * enrollment, so KeyringServiceProvider binds this in place of its own.
 */
class RequirePasswordChange extends KeyringRequirePasswordChange
{
    protected function isExcepted(Request $request): bool
    {
        return $request->routeIs('api.me') || parent::isExcepted($request);
    }
}
