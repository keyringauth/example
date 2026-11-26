<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Support\Frontend;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Keyring answers JSON requests with their status in the body, but a few
 * things only ever go to the session as flash data, for the next page:
 * the "was this you?" alerts a sign in finds, and the odd status a JSON
 * client never sees in a body, such as "sign-in-to-verify" when an emailed
 * verification link is opened signed out.
 *
 * Flash data only lasts for the next request, and a headless frontend makes
 * several (its server rendering, parallel fetches), so any of them could
 * use it up. In headless mode they're kept in the session instead, until
 * GET /api/me hands them over, once.
 */
class KeepFlashForHeadless
{
    public const string KEY = 'headless.flash';

    /**
     * The flashed keys, and the prop each comes back as from /api/me.
     */
    public const array KEYS = [
        'status' => 'status',
        'keyring.alerts' => 'keyringAlerts',
    ];

    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        if (! Frontend::headless() || ! $request->hasSession()) {
            return $response;
        }

        $session = $request->session();
        $flashed = (array) $session->get('_flash.new', []);

        foreach (self::KEYS as $key => $prop) {
            $value = $session->get($key);

            if (in_array($key, $flashed, true) && $value !== null && $value !== []) {
                $session->put(self::KEY.'.'.$prop, $value);
            }
        }

        return $response;
    }
}
