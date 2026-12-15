<?php

//note
//ssh -L 3307:127.0.0.1:3306 noah@archimede.noahquagh.com -N
//doc http://127.0.0.1:8000/docs/api
//php artisan serve

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\OIDCController;
use Illuminate\Support\Facades\Route;

Route::post('/login', [AuthController::class, 'login']);
Route::post('/register', [AuthController::class, 'register']);
Route::get('/details', [AuthController::class, 'details']);

Route::get('/oidc', [OIDCController::class, 'details']);
Route::match(['get', 'post'], '/oidc/callback', [OIDCController::class, 'callback']);

Route::middleware(['auth:sanctum'])->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/refresh', [AuthController::class, 'refresh']);
    Route::post('/logout', [AuthController::class, 'logout']);
});
