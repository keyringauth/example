<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\View;
use Symfony\Component\HttpFoundation\Response;

class HandleAppearance
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        View::share('appearance', self::appearance($request));

        return $next($request);
    }

    /**
     * The appearance the browser's cookie asks for: light, dark or system.
     * The cookie isn't encrypted (bootstrap/app.php), so anyone can set it
     * to anything, and anything else is system.
     *
     * @return 'light'|'dark'|'system'
     */
    public static function appearance(Request $request): string
    {
        $appearance = $request->cookie('appearance');

        return match ($appearance) {
            'light', 'dark' => $appearance,
            default => 'system',
        };
    }
}
