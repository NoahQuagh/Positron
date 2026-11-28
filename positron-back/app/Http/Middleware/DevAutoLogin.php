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
