<?php

use App\Http\Controllers\Settings\ProfileController;
use App\Http\Controllers\Settings\SecurityController;
use App\Http\Responses\PageResponse;
use App\Support\Frontend;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth'])->group(function () {
    // Only the Inertia app's: in headless mode /settings is the frontend's
    // to send on, and Laravel's redirect would leave out the /backend prefix.
    if (! Frontend::headless()) {
        Route::redirect('settings', '/settings/profile');
    }

    Route::get('settings/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('settings/profile', [ProfileController::class, 'update'])->name('profile.update');
});

Route::middleware(['auth', 'verified'])->group(function () {
    // Changing how someone signs in, or deleting the account, needs a recent
    // verification. Keyring asks for a second factor when the user has one.
    Route::middleware('keyring.fresh:15m')->group(function () {
        Route::get('settings/security', [SecurityController::class, 'edit'])->name('security.edit');
        Route::delete('settings/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
    });

    // No props: the theme is kept in the browser. A headless frontend gets
    // {"page": "settings/appearance", "props": {}}, and a 404 for anything
    // but JSON, like every other page.
    Route::get('settings/appearance', fn () => new PageResponse('settings/appearance'))->name('appearance.edit');
});

// Where a password manager sends people to add or manage a passkey: the
// frontend's security page in headless mode, which only works when the
// frontend passes /.well-known/passkey-endpoints on to Laravel.
Route::get('.well-known/passkey-endpoints', function () {
    $page = Frontend::headless() ? config('app.frontend_url').'/settings/security' : route('security.edit');

    return response()->json(['enroll' => $page, 'manage' => $page]);
})->name('well-known.passkeys');
