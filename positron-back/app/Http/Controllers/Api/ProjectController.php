<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProjectResource;
use App\Models\Project;
use Illuminate\Http\Request;

class ProjectController extends Controller
{
    public function show(string $uuid)
    {
        $project = Project::with([
            'status',
            'access',
            'owner.role',
            'members.role',
            'sprints',
            'sprints.statut',
            'tasks.reporter.role',
            'tasks.status',
            'tasks.priority',
            'tasks.assignees.role',
            'tasks.etiquettes',
            'resources.types',
        ])
            ->where('pro_uuid', $uuid)
            ->firstOrFail();

        return response()->json([
            'success' => true,
            'inout' =>
                new ProjectResource($project)
        ], 200);
    }

    public function destroy(Request $request, string $uuid)
    {
        $project = Project::where('pro_uuid', $uuid)->firstOrFail();

        $currentUserId = $request->user()?->use_id ?? $request->input('user_id');

        if ($currentUserId && $project->pro_owner_id !== (int) $currentUserId) {
            return response()->json([
                'success' => false,
                'message' => 'Projet introuvable ou accès refusé.'
            ], 403);
        }

        $project->archive();

        return response()->json([
            'success' => true,
            'message' => 'Projet supprimé avec succès.'
        ], 200);
    }
}
