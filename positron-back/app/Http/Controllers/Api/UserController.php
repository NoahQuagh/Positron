<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\NotificationResource;
use App\Http\Resources\ProjectResource;
use App\Http\Resources\TaskResource;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\UserDashboardService;
use Illuminate\Http\Request;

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
            'inout' => new UserResource($user)
        ], 200);
    }

    public function dashboard(Request $request, UserDashboardService $dashboardService)
    {
        $user = $request->user();

        return response()->json([
            'success' => true,
            'inout' => [
                'dashboard' => $dashboardService->getDashboardForUser($user)
            ]
        ], 200);
    }

    public function contributions(Request $request)
    {
        $user = $request->user();

        return response()->json([
            'success' => true,
            'inout' => [
                'contributions' => ProjectResource::collection($user->getContributions())
            ]
        ], 200);
    }

    public function projects(Request $request)
    {
        $user = $request->user();

        return response()->json([
            'success' => true,
            'inout' => [
                'projects' => ProjectResource::collection($user->getOwnedProjects())
            ]
        ], 200);
    }

    public function tasks(Request $request)
    {
        $user = $request->user();

        return response()->json([
            'success' => true,
            'inout' => [
                'tasks' => TaskResource::collection($user->getAssignedTasks())
            ]
        ], 200);
    }

    public function notifications(Request $request)
    {
        $user = $request->user();

        return response()->json([
            'success' => true,
            'inout' => [
                'notifications' => NotificationResource::collection($user->getUserNotifications())
            ]
        ], 200);
    }

    public function destroy(Request $request)
    {
        $user = $request->user();

        $user->archiveAccount();
        $user->tokens()->delete();

        return response()->json([
            'success' => true,
            'message' => 'Compte supprimé avec succès.'
        ], 200);
    }
}
