<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Models\UserPreference;
use cse\helpers\Session;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Maicol07\OpenIDConnect\Client;
use Maicol07\OpenIDConnect\CodeChallengeMethod;
use Maicol07\OpenIDConnect\OIDCClientException;
use Maicol07\OpenIDConnect\Scope;
use Maicol07\OpenIDConnect\UserInfo;
use Throwable;

class OIDCController extends Controller
{
    public function details(): JsonResponse
    {
        $isEnabled = (bool) config('services.oidc.enabled');
        $vendorName = config('services.oidc.vendor_name') ?: null;

        if (! $isEnabled) {
            return response()->json([
                'success' => true,
                'oidcDetails' => [
                    'vendorName' => $vendorName,
                    'isEnabled' => false,
                    'redirectUrl' => null,
                ],
            ]);
        }

        try {
            $this->ensureNativeSession();
            $client = $this->buildClient();
            $state = Str::random(40);
            $redirectUrl = $client->getAuthorizationUrl(state: $state);

            Cache::put(
                $this->stateCacheKey($state),
                [
                    'nonce' => Session::get('oidc_nonce'),
                    'code_verifier' => Session::get('oidc_code_verifier'),
                ],
                now()->addMinutes(10)
            );

            return response()->json([
                'success' => true,
                'oidcDetails' => [
                    'vendorName' => $vendorName,
                    'isEnabled' => true,
                    'redirectUrl' => $redirectUrl,
                ],
            ]);
        } catch (Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'Impossible d\'initialiser le fournisseur OIDC : '.$e->getMessage(),
            ], 502);
        }
    }

    public function callback(Request $request): JsonResponse
    {
        if (! (bool) config('services.oidc.enabled')) {
            return response()->json([
                'success' => false,
                'message' => 'L\'authentification OIDC est désactivée.',
            ], 403);
        }

        if ($request->filled('error')) {
            return response()->json([
                'success' => false,
                'message' => (string) $request->input('error_description', $request->input('error')),
            ], 400);
        }

        $validated = $request->validate([
            'code' => ['required', 'string'],
            'state' => ['required', 'string'],
        ]);

        $code = $validated['code'];
        $state = $validated['state'];

        $cachedState = Cache::pull($this->stateCacheKey($state));
        if ($cachedState === null) {
            return response()->json([
                'success' => false,
                'message' => 'Session OIDC invalide ou expirée. Veuillez réessayer.',
            ], 400);
        }

        $this->ensureNativeSession();
        Session::set('oidc_state', $state);
        if (! empty($cachedState['nonce'])) {
            Session::set('oidc_nonce', $cachedState['nonce']);
        }
        if (! empty($cachedState['code_verifier'])) {
            Session::set('oidc_code_verifier', $cachedState['code_verifier']);
        }

        // Maicol07\OpenIDConnect\Client uses Request::capture() internally
        $_GET['code'] = $code;
        $_GET['state'] = $state;

        try {
            $this->ensureNativeSession();
            $client = $this->buildClient();
            $client->authenticate();
            $userInfo = $client->getUserInfo();
        } catch (OIDCClientException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Échec de la validation OIDC : '.$e->getMessage(),
            ], 401);
        } catch (Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'Erreur lors de la communication avec le fournisseur OIDC : '.$e->getMessage(),
            ], 502);
        }

        $email = $userInfo->all()['email'] ?? null;


        if (empty($email)) {
            return response()->json([
                'success' => false,
                'message' => 'Aucune adresse e-mail n\'a été transmise par le fournisseur OIDC (vérifier les scopes).' . json_encode($userInfo->all()),
            ], 422);
        }

        $user = $this->resolveUser($userInfo);

        if ((int) $user->use_role_id === 3) {
            return response()->json([
                'success' => false,
                'message' => 'Ce compte est désactivé.',
            ], 403);
        }

        $user->load([
            'role',
            'preferences.theme',
            'preferences.langueRef',
            'preferences.accentColorRef',
        ]);

        $token = $user->createToken('positron-oidc-token')->plainTextToken;
        $resolvedUser = (new UserResource($user))->resolve($request);

        return response()->json([
            'success' => true,
            'data' => [
                'token' => $token,
                'user' => $resolvedUser['user'] ?? $resolvedUser,
            ],
        ]);
    }

    private function buildClient(): Client
    {
        $rawProviderUrl = trim((string) config('services.oidc.provider_url'));
        $providerUrl = rtrim(Str::before($rawProviderUrl, '/.well-known/openid-configuration'), '/');

        if ($providerUrl === '') {
            throw new OIDCClientException('OIDC_PROVIDER_URL n\'est pas configuré.');
        }

        $callbackUrl = trim((string) config('services.oidc.callback_route'));
        if ($callbackUrl === '') {
            $callbackUrl = url('/auth/oidc/callback');
        }

        $rawScopes = trim((string) config('services.oidc.scopes', ''));
        $parsedScopes = $rawScopes === ''
            ? [Scope::PROFILE, Scope::EMAIL]
            : array_values(array_filter(array_map(
                static fn (string $scope): ?Scope => Scope::tryFrom($scope),
                preg_split('/[\s,]+/', $rawScopes) ?: []
            )));

        // Client::getAuthorizationUrl() appends Scope::OPENID automatically
        $scopes = array_values(array_filter(
            $parsedScopes,
            static fn (Scope $scope): bool => $scope !== Scope::OPENID
        ));

        return new Client(
            client_id: (string) config('services.oidc.client_id'),
            client_secret: config('services.oidc.client_secret'),
            provider_url: $providerUrl,
            scopes: $scopes,
            redirect_uri: $callbackUrl,
            enable_pkce: true,
            enable_nonce: true,
            code_challenge_method: CodeChallengeMethod::S256,
            verify_ssl: (bool) config('services.oidc.verify_ssl', true),
        );
    }

    private function resolveUser(UserInfo $userInfo): User
    {
        $existing = User::where('use_email', $userInfo->email)->first();

        if ($existing !== null) {
            if (empty($existing->avatar_url) && ! empty($userInfo->picture)) {
                $existing->update(['avatar_url' => $userInfo->picture]);
            }

            return $existing;
        }

        [$firstName, $lastName] = $this->extractNames($userInfo);

        return DB::transaction(static function () use ($userInfo, $firstName, $lastName): User {
            $user = User::create([
                'use_nom' => $lastName,
                'use_prenom' => $firstName,
                'use_email' => $userInfo->email,
                'use_mot_de_passe' => Hash::make(Str::random(40)),
                'use_role_id' => 2,
                'avatar_url' => $userInfo->picture ?: null,
            ]);

            UserPreference::firstOrCreate([
                'tup_user_id' => $user->use_id,
            ]);

            return $user;
        });
    }

    /**
     * @return array{0: string, 1: string}
     */
    private function extractNames(UserInfo $userInfo): array
    {
        $firstName = trim((string) ($userInfo->given_name ?? ''));
        $lastName = trim((string) ($userInfo->family_name ?? ''));

        if ($firstName === '' && $lastName === '' && ! empty($userInfo->name)) {
            $parts = preg_split('/\s+/', trim((string) $userInfo->name), 2) ?: [];
            $firstName = $parts[0] ?? '';
            $lastName = $parts[1] ?? '';
        }

        if ($firstName === '') {
            $fallback = $userInfo->preferred_username ?: Str::before((string) $userInfo->email, '@');
            $firstName = $fallback !== '' ? (string) $fallback : 'Utilisateur';
        }

        if ($lastName === '') {
            $lastName = '-';
        }

        return [Str::limit($firstName, 100, ''), Str::limit($lastName, 100, '')];
    }

    private function ensureNativeSession(): void
    {
        if (session_status() === PHP_SESSION_NONE && ! headers_sent()) {
            Session::start([
                'use_cookies' => 0,
                'use_only_cookies' => 0,
                'cache_limiter' => '',
            ]);
        }
    }

    private function stateCacheKey(string $state): string
    {
        return 'oidc_state:'.$state;
    }
}
