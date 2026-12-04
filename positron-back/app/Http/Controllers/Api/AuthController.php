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
        if(getenv('DISABLE_DEFAULT_LOGIN') === 'true') {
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

        return response()->json([
            'success' => true,
            'data' => [
                'token' => $token,
                new UserResource($user),
            ],
        ], 200);
    }

    public function me(Request $request)
    {
        $user = $request->user()->load([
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

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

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
                'oidc' => getenv('OIDC_ENABLED') === "true",
                'classicLogin' => getenv('DISABLE_DEFAULT_LOGIN') !== "true",
                'registration' => getenv('DISABLE_DEFAULT_REGISTRATION') !== "true",
            ]
        ], 200);
    }

    public function oicdDetails(Request $request)
    {
        return response()->json([
            'success' => true,
            'oidcDetails' => [
                'vendorName' => getenv('OIDC_VENDOR_NAME') === false ? null : getenv('OIDC_VENDOR_NAME'),
                'isEnabled' => getenv('OIDC_ENABLED') === "true",
            ]
        ]);
    }
}
