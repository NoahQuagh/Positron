<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    public function login(Request $request)
    {
        if (config('services.auth.disable_default_login')) {
            return response()->json(['message' => 'Default login is disabled'], 403);
        }
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::with(['role', 'preferences.theme', 'preferences.langueRef', 'preferences.accentColorRef'])
            ->where('use_email', $credentials['email'])
            ->first();

        if (!$user || $user->use_role_id === 3 || !Hash::check($credentials['password'], $user->use_mot_de_passe)) {
            return response()->json([
                'success' => false,
                'message' => 'Identifiants incorrects ou compte désactivé.',
            ], 401);
        }

        $token = $user->createToken('together-react-token')->plainTextToken;
        $resolvedUser = (new UserResource($user))->resolve($request);

        return response()->json([
            'success' => true,
            'data' => [
                'token' => $token,
                'user' => $resolvedUser['user'] ?? $resolvedUser,
            ],
        ], 200);
    }

    public function me(Request $request)
    {
        $user = $request->user();

        if (!$user || (int) $user->use_role_id === 3) {
            $user?->currentAccessToken()?->delete();

            return response()->json([
                'success' => false,
                'message' => 'Session invalide ou compte désactivé.',
            ], 401);
        }

        $user->load([
            'role',
            'preferences.theme',
            'preferences.langueRef',
            'preferences.accentColorRef',
        ]);

        return response()->json([
            'success' => true,
            'data' => new UserResource($user),
        ], 200);
    }

    public function refresh(Request $request)
    {
        $user = $request->user();

        if (!$user || (int) $user->use_role_id === 3) {
            $user?->currentAccessToken()?->delete();

            return response()->json([
                'success' => false,
                'message' => 'Session invalide ou compte désactivé.',
            ], 401);
        }

        $user->load([
            'role',
            'preferences.theme',
            'preferences.langueRef',
            'preferences.accentColorRef',
        ]);

        $newToken = null;
        if ($request->boolean('rotate_token')) {
            $currentToken = $request->user()->currentAccessToken();
            $tokenName = $currentToken?->name ?: 'positron-auth-token';
            $newToken = $user->createToken($tokenName)->plainTextToken;
            $currentToken?->delete();
        }

        $resolvedUser = (new UserResource($user))->resolve($request);

        return response()->json([
            'success' => true,
            'data' => [
                'user' => $resolvedUser['user'] ?? $resolvedUser,
                ...($newToken !== null ? ['token' => $newToken] : []),
            ],
        ], 200);
    }

    public function logout(Request $request)
    {
        $request->user()?->currentAccessToken()?->delete();

        return response()->json([
            'success' => true,
            'message' => 'Déconnexion réussie.',
        ], 200);
    }

    public function details(Request $request)
    {
        return response()->json([
            'success' => true,
            'availableWays' => [
                'oidc' => (bool) config('services.oidc.enabled'),
                'classicLogin' => ! (bool) config('services.auth.disable_default_login'),
                'registration' => ! (bool) config('services.auth.disable_default_registration'),
            ],
        ], 200);
    }
}
