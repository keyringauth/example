<?php

use App\Http\Controllers\DashboardController;
use App\Http\Controllers\MeController;
use App\Http\Controllers\WelcomeController;
use Illuminate\Support\Facades\Route;

Route::get('/', WelcomeController::class)->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('dashboard', DashboardController::class)->name('dashboard');
});

// The shared props every Inertia page gets, for a headless frontend's
// layout (docs/headless-api.md). A web route like the rest, with the session
// and CSRF protection, so no Sanctum: on one origin the frontend calls it
// with the browser's cookies. Guests get it too, with no user.
Route::get('api/me', MeController::class)->name('api.me');

require __DIR__.'/settings.php';
require __DIR__.'/demo.php'; // @monorepo-only
