<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this types of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'auth' => [
        'disable_default_login' => filter_var(env('DISABLE_DEFAULT_LOGIN', false), FILTER_VALIDATE_BOOLEAN),
        'disable_default_registration' => filter_var(env('DISABLE_DEFAULT_REGISTRATION', false), FILTER_VALIDATE_BOOLEAN),
    ],

    'oidc' => [
        'enabled' => filter_var(env('OIDC_ENABLED', false), FILTER_VALIDATE_BOOLEAN),
        'vendor_name' => env('OIDC_VENDOR_NAME'),
        'client_id' => env('OIDC_CLIENT_ID'),
        'client_secret' => env('OIDC_CLIENT_SECRET'),
        'provider_url' => env('OIDC_PROVIDER_URL'),
        'callback_route' => env('OIDC_CALLBACK_ROUTE'),
        'scopes' => env('OIDC_SCOPES', 'openid profile email'),
        'verify_ssl' => filter_var(env('OIDC_VERIFY', env('APP_ENV') !== 'local'), FILTER_VALIDATE_BOOLEAN),
    ],

];
