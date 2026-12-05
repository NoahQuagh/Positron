<?php

//note
//ssh -L 3307:127.0.0.1:3306 noah@archimede.noahquagh.com -N
//doc http://127.0.0.1:8000/docs/api
//php artisan serve

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DiagramController;
use App\Http\Controllers\Api\LangController;
use App\Http\Controllers\Api\ProjectController;
use App\Http\Controllers\Api\RessourceController;
use App\Http\Controllers\Api\ThemeController;
use App\Http\Controllers\Api\UserController;
use App\Http\Middleware\DevAutoLogin;
use Illuminate\Support\Facades\Route;

Route::post('/login', [AuthController::class, 'login']);

Route::middleware(['auth:sanctum'])->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/refresh', [AuthController::class, 'refresh']);
    Route::post('/logout', [AuthController::class, 'logout']);
});

$authMiddleware = app()->isLocal()
    ? [DevAutoLogin::class]
    : ['auth:sanctum'];

Route::middleware($authMiddleware)->group(function () {
    Route::get('/me/dashboard', [UserController::class, 'dashboard']);
    Route::get('/me/projects', [UserController::class, 'projects']);
    Route::get('/me/contributions', [UserController::class, 'contributions']);
    Route::get('/me/tasks', [UserController::class, 'tasks']);
    Route::get('/me/notifications', [UserController::class, 'notifications']);
    Route::delete('/me', [UserController::class, 'destroy']);

    Route::get('/users/{id}', [UserController::class, 'show']);

    Route::get('/projects/{uuid}', [ProjectController::class, 'show']);
    Route::get('/app/lang', [LangController::class, 'show']);
    Route::get('/app/theme', [ThemeController::class, 'show']);
    Route::get('/app/ressource', [RessourceController::class, 'show']);
    Route::delete('/projects/{uuid}', [ProjectController::class, 'destroy']);

    Route::get('/diagrams/mcd/{uuid}', [DiagramController::class, 'show']);
    Route::get('/diagrams/mcd', [DiagramController::class, 'index']);
    Route::post('/diagrams/mcd', [DiagramController::class, 'saveDiagram']);
    Route::delete('/diagrams/mcd/{uuid}', [DiagramController::class, 'destroy']);
});

