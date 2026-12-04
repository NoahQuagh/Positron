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
Route::get('/details', [AuthController::class, 'details']);
Route::get('/oidc', [AuthController::class, 'oicdDetails']);
