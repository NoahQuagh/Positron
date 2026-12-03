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

$authMiddleware = !app()->isLocal()
    ? [DevAutoLogin::class]
    : ['auth:sanctum'];

Route::middleware($authMiddleware)->group(function () {
    Route::get('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);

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

    Route::get('/diagram/mcd/{uuid}',[DiagramController::class, 'findMcdByUuid']);//un diagram mcd du current user
    Route::get('/diagram/mcd',[DiagramController::class, 'findAll']);
    Route::post('/diagram/mcd',[DiagramController::class, 'saveDiagram']);//save ou creer un diagram du current user avec les infos dans le body
    Route::delete('/diagram/mcd/{uuid}',[DiagramController::class, 'delDiagram']);//suprime me diagram uuid du current user
});

