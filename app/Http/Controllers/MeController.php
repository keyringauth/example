<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\KeepFlashForHeadless;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Keyring\Facades\Keyring;

class MeController extends Controller
{
    /**
     * What every Inertia page gets as shared props, for a headless frontend's
     * layout: the signed-in user (null for a guest), the app's name, and
     * the flashed status and "was this you?" alerts, which come back once
     * (KeepFlashForHeadless). Guests get it too, for the sign-in pages.
     */
    public function __invoke(Request $request, HandleInertiaRequests $inertia): JsonResponse
    {
        $props = array_map(value(...), $inertia->sharedProps($request));

        /** @var array{status?: string, keyringAlerts?: list<array<string, mixed>>} $kept */
        $kept = $request->session()->pull(KeepFlashForHeadless::KEY, []);

        $status = $kept['status'] ?? $props['status'];

        return new JsonResponse([
            ...$props,
            'status' => $status,
            'statusMessage' => Keyring::statusMessage($status),
            'keyringAlerts' => $kept['keyringAlerts'] ?? $props['keyringAlerts'],
        ]);
    }
}
