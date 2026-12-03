<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\DiagramsModel;
use Illuminate\Http\Request;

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
        $ownerId = $user->use_id ?? $user->id;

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

        if ($uuid && $diagramModel->findByUuid($uuid)) {
            $savedDiagram = $diagramModel->updateDiagram($uuid, $ownerId, $payload);
            if (!$savedDiagram) {
                return response()->json([
                    'success' => false,
                    'message' => 'Accès refusé pour modifier ce diagramme.',
                ], 403);
            }
        } else {
            $savedDiagram = $diagramModel->newDiagram($ownerId, $payload);
        }

        return response()->json([
            'success' => true,
            'data'    => $savedDiagram,
        ], 200);
    }

    public function show(Request $request, string $uuid)
    {
        $user = $request->user();
        $ownerId = $user->use_id ?? $user->id;

        $diagram = (new DiagramsModel())->findByUuid($uuid);

        if (!$diagram) {
            return response()->json([
                'success' => false,
                'message' => 'Diagramme introuvable.',
            ], 404);
        }

        if ($diagram->sdi_owner_id !== $ownerId && !$diagram->sdi_is_public) {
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
     * Liste tous les diagrammes de l'utilisateur connecté.
     */
    public function index(Request $request)
    {
        $user = $request->user();
        $ownerId = $user->use_id ?? $user->id;

        $diagrams = DiagramsModel::where('sdi_owner_id', $ownerId)
            ->orderByDesc('updated_at')
            ->get(['sdi_id', 'sdi_uuid', 'sdi_title', 'sdi_description', 'sdi_diagram_type_id', 'sdi_is_public', 'sdi_version', 'updated_at']);

        return response()->json([
            'success' => true,
            'data'    => $diagrams,
        ], 200);
    }

    public function destroy(Request $request, string $uuid)
    {
        $user = $request->user();
        $ownerId = $user->use_id ?? $user->id;

        $diagram = DiagramsModel::where('sdi_uuid', $uuid)
            ->where('sdi_owner_id', $ownerId)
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
