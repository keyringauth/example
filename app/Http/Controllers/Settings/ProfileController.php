<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ProfileUpdateRequest;
use App\Http\Responses\PageResponse;
use App\Support\Frontend;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Keyring\Changes\EmailChanges;
use Symfony\Component\HttpFoundation\Response;

class ProfileController extends Controller
{
    /**
     * Show the user's profile settings page.
     */
    public function edit(Request $request, EmailChanges $changes): PageResponse
    {
        $pending = $changes->pending($request->user());

        return new PageResponse('settings/profile', [
            'mustVerifyEmail' => $request->user() instanceof MustVerifyEmail,
            'pendingEmail' => $pending === null ? null : [
                'email' => $pending->value,
                'confirmed' => $pending->confirmed_at !== null,
                'needsCurrentConfirmation' => $pending->needsCurrentConfirmation(),
                'expiresAt' => $pending->expires_at->toIso8601String(),
            ],
        ]);
    }

    /**
     * Update the user's name. The email address is protected by Keyring and
     * changes through its confirmed flow (POST /user/email) instead.
     *
     * A JSON request gets the status in the body, as Keyring's own changes
     * answer, instead of a toast flashed for the next page.
     */
    public function update(ProfileUpdateRequest $request): RedirectResponse|JsonResponse
    {
        $request->user()->update($request->validated());

        if (Frontend::wantsJson($request)) {
            return new JsonResponse(['status' => 'profile-updated', 'message' => __('Profile updated.')]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Profile updated.')]);

        return to_route('profile.edit');
    }

    /**
     * Delete the user's account. Keyring removes their sign-in methods,
     * devices and sessions along with it. A JSON request gets a 204, as
     * signing out does, and the frontend goes to its own front page.
     */
    public function destroy(Request $request): RedirectResponse|Response
    {
        $user = $request->user();

        Auth::logout();

        $user->delete();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        if (Frontend::wantsJson($request)) {
            return response()->noContent();
        }

        return redirect('/');
    }
}
