<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Models\UserPreference;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    public function login(Request $request)
    {
        if (config('services.auth.disable_default_login')) {
            return response()->json([
                'success' => false,
                'message' => 'La connexion par e-mail et mot de passe est désactivée.',
            ], 403);
        }

        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ], [
            'email.required' => 'L\'adresse e-mail est obligatoire.',
            'email.email' => 'L\'adresse e-mail n\'est pas valide.',
            'password.required' => 'Le mot de passe est obligatoire.',
        ]);

        $user = User::where('use_email', strtolower(trim($credentials['email'])))->first();

        if (!$user || (int) $user->use_role_id === 3 || !Hash::check($credentials['password'], $user->use_mot_de_passe)) {
            return response()->json([
                'success' => false,
                'message' => 'Identifiants incorrects ou compte désactivé.',
            ], 401);
        }

        UserPreference::firstOrCreate([
            'tup_user_id' => $user->use_id,
        ]);

        $user->load([
            'role',
            'preferences.theme',
            'preferences.langueRef',
            'preferences.accentColorRef',
        ]);

        $token = $user->createToken('positron-auth-token')->plainTextToken;
        $resolvedUser = (new UserResource($user))->resolve($request);

        return response()->json([
            'success' => true,
            'data' => [
                'token' => $token,
                'user' => $resolvedUser['user'] ?? $resolvedUser,
            ],
        ], 200);
    }

    public function register(Request $request)
    {
        if (config('services.auth.disable_default_registration')) {
            return response()->json([
                'success' => false,
                'message' => 'La création de compte est désactivée.',
            ], 403);
        }

        $validated = $request->validate([
            'firstName' => ['required', 'string', 'max:100'],
            'lastName' => ['required', 'string', 'max:100'],
            'email' => ['required', 'string', 'email', 'max:180', 'unique:TOG_USERS,use_email'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'acceptTerms' => ['accepted'],
        ], [
            'firstName.required' => 'Le prénom est obligatoire.',
            'lastName.required' => 'Le nom est obligatoire.',
            'email.required' => 'L\'adresse e-mail est obligatoire.',
            'email.email' => 'L\'adresse e-mail n\'est pas valide.',
            'email.unique' => 'Cette adresse e-mail est déjà utilisée.',
            'password.required' => 'Le mot de passe est obligatoire.',
            'password.min' => 'Le mot de passe doit contenir au moins 8 caractères.',
            'password.confirmed' => 'Les mots de passe ne correspondent pas.',
            'acceptTerms.accepted' => 'Vous devez accepter les CGU.',
        ]);

        $user = DB::transaction(static function () use ($validated): User {
            $created = User::create([
                'use_prenom' => trim($validated['firstName']),
                'use_nom' => trim($validated['lastName']),
                'use_email' => strtolower(trim($validated['email'])),
                'use_mot_de_passe' => Hash::make($validated['password']),
                'use_role_id' => 2,
                'avatar_url' => null,
            ]);

            UserPreference::firstOrCreate([
                'tup_user_id' => $created->use_id,
            ]);

            return $created;
        });

        $user->load([
            'role',
            'preferences.theme',
            'preferences.langueRef',
            'preferences.accentColorRef',
        ]);

        $token = $user->createToken('positron-auth-token')->plainTextToken;
        $resolvedUser = (new UserResource($user))->resolve($request);

        return response()->json([
            'success' => true,
            'message' => 'Compte créé avec succès.',
            'data' => [
                'token' => $token,
                'user' => $resolvedUser['user'] ?? $resolvedUser,
            ],
        ], 201);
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
