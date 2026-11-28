<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\NotificationResource;
use App\Http\Resources\ProjectResource;
use App\Http\Resources\TaskResource;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\UserDashboardService;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class UserController extends Controller
{
    public function show(int $id)
    {
        $user = User::with([
            'role',
            'preferences.theme',
            'preferences.langueRef',
            'preferences.accentColorRef',
        ])->findOrFail($id);

        return response()->json([
            'success' => true,
            'data' => [
                new UserResource($user)
            ]
        ], 200);
    }
    public function dashboard(int $id, UserDashboardService $dashboardService)
    {
        $user = User::findOrFail($id);

        return response()->json([
            'success' => true,
            'data' => [
                'dashboard' => $dashboardService->getDashboardForUser($user)
            ]
        ], 200);
    }

    public function contributions(int $id)
    {
        $user = User::findOrFail($id);

        return response()->json([
            'success' => true,
            'data' => [
                'contributions' => ProjectResource::collection($user->getContributions())
            ]
        ], 200);
    }

    public function projects(int $id)
    {
        $user = User::findOrFail($id);

        return response()->json([
            'success' => true,
            'data' => [
                'projects' => ProjectResource::collection($user->getOwnedProjects())
            ]
        ], 200);
    }

    public function tasks(int $id)
    {
        $user = User::findOrFail($id);

        return response()->json([
            'success' => true,
            'data' => [
                'tasks' => TaskResource::collection($user->getAssignedTasks())
            ]
        ], 200);
    }

    public function notifications(int $id)
    {
        $user = User::findOrFail($id);

        return response()->json([
            'success' => true,
            'data' => [
                'notifications' => NotificationResource::collection($user->getUserNotifications())
            ]
        ], 200);
    }

    public function destroy(int $id)
    {
        $user = User::findOrFail($id);

        if (auth()->id() !== $user->use_id) {
            return response()->json([
                'success' => false,
                'message' => 'Accès refusé.'
            ], 403);
        }

        $user->archiveAccount();
        $user->tokens()->delete();

        return response()->json([
            'success' => true,
            'message' => 'Compte supprimé avec succès.'
        ], 200);
    }
}

