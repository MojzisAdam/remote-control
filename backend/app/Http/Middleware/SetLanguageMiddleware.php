<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Illuminate\Support\Facades\App;

class SetLanguageMiddleware
{
    private const SUPPORTED_LOCALES = ['en', 'cs'];

    /**
     * Handle an incoming request.
     *
     */
    public function handle(Request $request, Closure $next): Response
    {
        $requested = $request->header('Accept-Language')
            ?? $request->query('lang')
            ?? config('app.locale');

        // Accept both the plain "cs" the frontend sends and full browser values such as "cs-CZ,cs;q=0.9,en;q=0.8".
        $locale = strtolower(substr(trim(explode(',', (string) $requested)[0]), 0, 2));

        if (!in_array($locale, self::SUPPORTED_LOCALES, true)) {
            $locale = config('app.locale');
        }

        App::setLocale($locale);

        return $next($request);
    }
}