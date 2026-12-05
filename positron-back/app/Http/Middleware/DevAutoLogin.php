<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class DevAutoLogin
{
    public function handle(Request $request, Closure $next)
    {
        if ($request->bearerToken()) {
            $sanctumUser = Auth::guard('sanctum')->user();
            if (!$sanctumUser) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthenticated.',
                ], 401);
            }

            Auth::shouldUse('sanctum');
            Auth::setUser($sanctumUser);
            $request->setUserResolver(fn () => $sanctumUser);

            return $next($request);
        }

        if (app()->isLocal() && !$request->user()) {
            $devUser = User::find(1) ?? User::first();
            if ($devUser) {
                Auth::setUser($devUser);
                $request->setUserResolver(fn () => $devUser);
            }
        }

        return $next($request);
    }
}
