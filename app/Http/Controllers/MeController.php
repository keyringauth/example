<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Http\Middleware\HandleInertiaRequests;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MeController extends Controller
{
    /**
     * What every Inertia page gets as shared props, for a headless frontend's
     * layout: the signed-in user (null for a guest), the app's name and the
     * rest of HandleInertiaRequests::sharedProps(). Guests get it too, for
     * the sign-in pages. Flashed statuses and alerts aren't here: Keyring
     * answers a JSON request with them in the body.
     *
     * It says who's signed in, so it's never cached, as Keyring's pages
     * aren't.
     */
    public function __invoke(Request $request, HandleInertiaRequests $inertia): JsonResponse
    {
        return new JsonResponse(array_map(value(...), $inertia->sharedProps($request)), headers: [
            'Cache-Control' => 'no-store, private',
        ]);
    }
}
