<?php

namespace App\Http\Middleware;

use App\Demo\DemoProps; // @monorepo-only
use Illuminate\Http\Request;
use Inertia\Middleware;
use Keyring\Facades\Keyring;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            ...$this->sharedProps($request),
            // Keyring flashes a status key after changes ("device-revoked"...)
            // and "was this you?" alerts after signing in, for the next page.
            // A headless frontend gets both in the JSON answers themselves
            // instead (docs/headless-api.md), so /api/me leaves them out.
            'status' => fn () => $request->session()->get('status'),
            'statusMessage' => fn () => Keyring::statusMessage($request->session()->get('status')),
            'keyringAlerts' => fn () => $request->session()->get('keyring.alerts', []),
        ];
    }

    /**
     * The app's own shared props, other than the flashed ones: what a
     * headless frontend's layout gets, resolved, from GET /api/me
     * (MeController).
     *
     * @return array<string, mixed>
     */
    public function sharedProps(Request $request): array
    {
        return [
            'name' => config('app.name'),
            'auth' => [
                'user' => $request->user(),
            ],
            // A recovery code has been used, so it's time to make a new set.
            'replaceRecoveryCodes' => fn () => (bool) $request->user()?->keyring->shouldReplaceRecoveryCodes(),
            'demoLocation' => fn () => DemoProps::location($request), // @monorepo-only
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
        ];
    }
}
