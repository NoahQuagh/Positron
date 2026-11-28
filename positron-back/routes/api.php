<?php

//note
//ssh -L 3307:127.0.0.1:3306 noah@archimede.noahquagh.com -N
//doc http://127.0.0.1:8000/docs/api
//php artisan serve

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\LangController;
use App\Http\Controllers\Api\ProjectController;
use App\Http\Controllers\Api\RessourceController;
use App\Http\Controllers\Api\ThemeController;
use App\Http\Controllers\Api\UserController;
use App\Http\Middleware\DevAutoLogin;
use Illuminate\Support\Facades\Route;

Route::post('/login', [AuthController::class, 'login']);

$authMiddleware = app()->isLocal()
    ? [DevAutoLogin::class]
    : ['auth:sanctum'];

Route::middleware($authMiddleware)->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);//todo a retier

    Route::get('/projects/{uuid}', [ProjectController::class, 'show']);
    Route::get('/users/{id}', [UserController::class, 'show']);
    Route::get('/users/{id}/dashboard', [UserController::class, 'dashboard']);
    Route::get('/app/lang', [LangController::class, 'show']);
    Route::get('/app/theme', [ThemeController::class, 'show']);
    Route::get('/app/ressource', [RessourceController::class, 'show']);
    Route::get('/users/{id}/contributions', [UserController::class, 'contributions']);
    Route::get('/users/{id}/projects', [UserController::class, 'projects']);
    Route::get('/users/{id}/tasks', [UserController::class, 'tasks']);
    Route::get('/users/{id}/notifications', [UserController::class, 'notifications']);

    Route::delete('/users/{id}', [UserController::class, 'destroy']);
    Route::delete('/projects/{uuid}', [ProjectController::class, 'destroy']);
});

