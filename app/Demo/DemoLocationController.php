<?php

namespace App\Demo;

use App\Http\Controllers\Controller;
use App\Support\Frontend;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\Response;

class DemoLocationController extends Controller
{
    /**
     * The login page's "Pretend to be in" picker. It only puts this browser
     * somewhere else for the next sign in: what happens then is up to the
     * NewCountry and ImpossibleTravel signals. Only there with
     * KEYRING_LOCATOR=demo. A JSON request gets a 204 with the cookie.
     */
    public function __invoke(Request $request): RedirectResponse|Response
    {
        abort_unless(DemoLocator::enabled(), 404);

        $place = $request->validate([
            'place' => ['required', 'string', Rule::in(array_keys(DemoLocator::PLACES))],
        ])['place'];

        $cookie = cookie(DemoLocator::COOKIE, $place, 60 * 24 * 30);

        if (Frontend::wantsJson($request)) {
            return response()->noContent()->withCookie($cookie);
        }

        return back()->withCookie($cookie);
    }
}
