<?php

use Illuminate\Support\Facades\Route;

Route::get('/cdn/avatars/{filename}', function (string $filename) {
    $safeName = basename($filename);
    $paths = [
        storage_path("app/public/avatars/{$safeName}")
    ];

    foreach ($paths as $path) {
        if (is_file($path)) {
            return response()->file($path, [
                'Cache-Control' => 'public, max-age=86400',
            ]);
        }
    }

    abort(404);
})->where('filename', '[A-Za-z0-9._-]+');
