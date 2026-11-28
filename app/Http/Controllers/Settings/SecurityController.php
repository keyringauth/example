<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Responses\PageResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Keyring\Changes\AuthenticatorChanges;
use Keyring\Contracts\Enrollable;
use Keyring\Devices\DeviceManager;
use Keyring\Enums\Category;
use Keyring\Facades\Keyring;
use Keyring\Models\Authenticator;
use Keyring\Models\SecurityEvent;
use Keyring\Sessions\SessionAssurance;
use Keyring\Sessions\Sessions;

class SecurityController extends Controller
{
    /**
     * Sign-in methods, devices, sessions and recent activity. Changes go
     * straight to Keyring's routes (/user/authenticators, /user/devices,
     * /user/sessions, /user/password).
     *
     * This is also where Keyring sends people who have something to do
     * first: set up a second factor (keyring.enrollment_url) or choose a new
     * password (keyring.password_change_url). The page says which.
     *
     * A headless frontend loads the same props as JSON (PageResponse).
     */
    public function edit(Request $request, DeviceManager $devices, Sessions $sessions, SessionAssurance $assurance, AuthenticatorChanges $changes): PageResponse
    {
        $user = $request->user();
        $enrollable = Keyring::registered()->filter(fn ($factor) => $factor instanceof Enrollable);
        // While a sign-in method is new, or one was just removed, Keyring
        // refuses to remove, rename or replace the ones the account has had
        // a while ("Frozen Sign-In Methods" in its docs).
        $freeze = $changes->frozen($user);

        return new PageResponse('settings/security', [
            'authenticators' => $user->keyring->all()
                ->reject(fn (Authenticator $authenticator) => $authenticator->isVirtual())
                ->map(fn (Authenticator $authenticator) => [
                    ...$authenticator->factor()->present($authenticator),
                    'isDefault' => $authenticator->is_default,
                    // Held by the freeze: one the account has had a while,
                    // and counts on (a factor, or recovery codes with some
                    // left), as Keyring decides it. A newer one can always
                    // be removed, and an emailed code isn't a factor.
                    'frozen' => $freeze !== null
                        && $user->keyring->isEstablished($authenticator)
                        && array_any($authenticator->factor()->categories($authenticator), fn (Category $category) => $category->authenticates()),
                ])
                ->values(),
            'enrollable' => $enrollable->map(fn ($factor) => $factor->key())->values(),
            // The factors that take the current password to add: second
            // factors, while the account has a password and no second
            // factor it has had a while. Asked for before beginning.
            'passwordToAdd' => $enrollable
                ->filter(fn (Enrollable $factor) => $changes->needsPassword($user, $factor))
                ->map(fn (Enrollable $factor) => $factor->key())
                ->values(),
            // Why, and until when (ISO 8601), or null when nothing's held.
            'frozen' => $freeze === null ? null : [...$freeze->toArray(), 'message' => $freeze->message()],
            'devices' => $devices->list($request, $user),
            'sessions' => $sessions->list($request, $user),
            'activity' => Keyring::activity($user, 20)->map(fn (SecurityEvent $event) => [
                'id' => $event->id,
                'type' => $event->type,
                'severity' => $event->severity->value,
                'factor' => $event->factor,
                // What each entry has to say for itself ("Entry Types" in
                // Keyring's docs): the factors a sign in used, the method
                // that was added, why a session ended, what risk found...
                'meta' => Arr::only($event->meta ?? [], ['factors', 'name', 'count', 'remaining', 'reason', 'reasons', 'resource']),
                // Some entries name the device. The rest have the browser
                // they came from.
                'device' => $event->meta['device'] ?? Keyring::describeDevice($event->user_agent),
                'ip' => $event->ip,
                'at' => $event->created_at->toIso8601String(),
            ]),
            'assurance' => $assurance->level()->name,
            // Recovery codes and emailed codes don't count as one.
            'hasSecondFactor' => $user->keyring->hasSecondFactor(),
            'mustChangePassword' => Keyring::requiresPasswordChange($user),
        ]);
    }
}
