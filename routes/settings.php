<?php

use App\Http\Controllers\Settings\ProfileController;
use App\Http\Controllers\Settings\SecurityController;
use App\Support\Frontend;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth'])->group(function () {
    Route::redirect('settings', '/settings/profile');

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

    Route::inertia('settings/appearance', 'settings/appearance')->name('appearance.edit');
});

// Where a password manager sends people to add or manage a passkey: the
// frontend's security page in headless mode, which only works when the
// frontend passes /.well-known/passkey-endpoints on to Laravel.
Route::get('.well-known/passkey-endpoints', function () {
    $page = Frontend::headless() ? config('app.frontend_url').'/settings/security' : route('security.edit');

    return response()->json(['enroll' => $page, 'manage' => $page]);
})->name('well-known.passkeys');
