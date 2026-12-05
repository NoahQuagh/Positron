<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\DiagramsModel;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DiagramController extends Controller
{
    public function saveDiagram(Request $request)
    {
        $validated = $request->validate([
            'diagram_uuid'        => ['nullable', 'string', 'max:36'],
            'diagram_title'       => ['nullable', 'string', 'max:255'],
            'diagram_description' => ['nullable', 'string'],
            'diagram_type'        => ['nullable', 'integer'],
            'diagram'             => ['required', 'array'],
            'diagram_isPublic'    => ['nullable', 'boolean'],
        ]);

        $user = $request->user();
        $userId = (int) ($user->use_id ?? $user->id);

        $diagramModel = new DiagramsModel();
        $uuid = $validated['diagram_uuid'] ?? null;

        $payload = [
            'sdi_uuid'            => $uuid,
            'sdi_title'           => $validated['diagram_title'] ?? 'Sans titre',
            'sdi_description'     => $validated['diagram_description'] ?? null,
            'sdi_diagram_type_id' => $validated['diagram_type'] ?? 1,
            'sdi_diagram'         => $validated['diagram'],
            'sdi_is_public'       => $validated['diagram_isPublic'] ?? false,
        ];

        $existing = $uuid ? $diagramModel->findByUuid($uuid) : null;

        if ($existing) {
            $isOwner = (int) $existing->sdi_owner_id === $userId;
            $isInvited = DB::table('STU_DIAGRAM_COLLABORATORS')
                ->where('sdc_diagram_id', $existing->sdi_id)
                ->where('sdc_user_id', $userId)
                ->exists();

            if (!$isOwner && !$isInvited) {
                return response()->json([
                    'success' => false,
                    'message' => 'Accès refusé pour modifier ce diagramme.',
                ], 403);
            }

            // On passe sdi_owner_id au modèle pour que updateDiagram trouve bien la ligne
            $savedDiagram = $diagramModel->updateDiagram($uuid, (int) $existing->sdi_owner_id, $payload);

            if (!$savedDiagram) {
                return response()->json([
                    'success' => false,
                    'message' => 'Erreur lors de la mise à jour du diagramme.',
                ], 500);
            }
        } else {
            $savedDiagram = $diagramModel->newDiagram($userId, $payload);
        }

        return response()->json([
            'success' => true,
            'data'    => $savedDiagram,
        ], 200);
    }

    public function show(Request $request, string $uuid)
    {
        $user = $request->user();
        $userId = (int) ($user->use_id ?? $user->id);

        $diagram = (new DiagramsModel())->findByUuid($uuid);

        if (!$diagram) {
            return response()->json([
                'success' => false,
                'message' => 'Diagramme introuvable.',
            ], 404);
        }

        $isOwner = (int) $diagram->sdi_owner_id === $userId;
        $isInvited = DB::table('STU_DIAGRAM_COLLABORATORS')
            ->where('sdc_diagram_id', $diagram->sdi_id)
            ->where('sdc_user_id', $userId)
            ->exists();

        if (!$isOwner && !$isInvited && !$diagram->sdi_is_public) {
            return response()->json([
                'success' => false,
                'message' => 'Accès non autorisé à ce diagramme.',
            ], 403);
        }

        return response()->json([
            'success' => true,
            'data'    => $diagram,
        ], 200);
    }

    /**
     * Liste tous les diagrammes de l'utilisateur connecté (créés par lui + partagés avec lui).
     */
    public function index(Request $request)
    {
        $user = $request->user();
        $userId = (int) ($user->use_id ?? $user->id);

        $sharedDiagramIds = DB::table('STU_DIAGRAM_COLLABORATORS')
            ->where('sdc_user_id', $userId)
            ->pluck('sdc_diagram_id');

        $diagrams = DiagramsModel::where('sdi_owner_id', $userId)
            ->orWhereIn('sdi_id', $sharedDiagramIds)
            ->orderByDesc('updated_at')
            ->get([
                'sdi_id',
                'sdi_uuid',
                'sdi_owner_id',
                'sdi_title',
                'sdi_description',
                'sdi_diagram_type_id',
                'sdi_is_public',
                'sdi_version',
                'updated_at',
            ])
            ->map(function ($d) use ($userId) {
                $d->is_owner = (int) $d->sdi_owner_id === $userId;
                return $d;
            });

        return response()->json([
            'success' => true,
            'data'    => $diagrams,
        ], 200);
    }

    public function destroy(Request $request, string $uuid)
    {
        $user = $request->user();
        $userId = (int) ($user->use_id ?? $user->id);

        $diagram = DiagramsModel::where('sdi_uuid', $uuid)
            ->where('sdi_owner_id', $userId)
            ->first();

        if (!$diagram) {
            return response()->json([
                'success' => false,
                'message' => 'Diagramme introuvable ou accès refusé.',
            ], 404);
        }

        $diagram->delete();

        return response()->json([
            'success' => true,
            'message' => 'Diagramme supprimé.',
        ], 200);
    }
}
