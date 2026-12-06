<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\DiagramResource;
use App\Models\DiagramsModel;
use Illuminate\Database\UniqueConstraintViolationException;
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
        $userId = (int) ($user->use_id ?? $user->id);

        $diagramModel = new DiagramsModel();
        $uuid = $validated['diagram_uuid'] ?? null;

        $payload = [
            'sdi_uuid'            => $uuid,
            'sdi_title'           => trim((string) ($validated['diagram_title'] ?? '')) ?: 'Sans titre',
            'sdi_description'     => $validated['diagram_description'] ?? null,
            'sdi_diagram_type_id' => $validated['diagram_type'] ?? 1,
            'sdi_diagram'         => $validated['diagram'],
            'sdi_is_public'       => $validated['diagram_isPublic'] ?? false,
        ];

        $existing = $uuid ? $diagramModel->findByUuid($uuid) : null;
        $ownerId = $existing ? (int) $existing->sdi_owner_id : $userId;

        if ($existing) {
            if (!$existing->canEdit($userId)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Accès refusé pour modifier ce diagramme.',
                ], 403);
            }

            // Si un autre diagramme du propriétaire a déjà ce titre, on évite l'erreur SQL
            $payload['sdi_title'] = DiagramsModel::resolveUniqueTitle($ownerId, $payload['sdi_title'], $uuid);

            $savedDiagram = $diagramModel->updateDiagram($uuid, $ownerId, $payload);

            if (!$savedDiagram) {
                return response()->json([
                    'success' => false,
                    'message' => 'Erreur lors de la mise à jour du diagramme.',
                ], 500);
            }
        } else {
            // À la création : on refuse si le titre existe déjà pour cet utilisateur
            if (DiagramsModel::titleExistsForOwner($userId, $payload['sdi_title'])) {
                return response()->json([
                    'success' => false,
                    'message' => "Vous avez déjà un diagramme nommé « {$payload['sdi_title']} ». Choisissez un autre titre.",
                ], 422);
            }

            $savedDiagram = $diagramModel->newDiagram($userId, $payload);
        }

        return response()->json([
            'success' => true,
            'data'    => new DiagramResource($savedDiagram),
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

        if (!$diagram->canView($userId)) {
            return response()->json([
                'success' => false,
                'message' => 'Accès non autorisé à ce diagramme.',
            ], 403);
        }

        return response()->json([
            'success' => true,
            'data'    => new DiagramResource($diagram),
        ], 200);
    }

    /**
     * Liste tous les diagrammes de l'utilisateur connecté (créés par lui + partagés avec lui).
     */
    public function index(Request $request)
    {
        $user = $request->user();
        $userId = (int) ($user->use_id ?? $user->id);

        $diagrams = DiagramsModel::getForUser($userId);

        return response()->json([
            'success' => true,
            'data'    => DiagramResource::collection($diagrams),
        ], 200);
    }

    public function destroy(Request $request, string $uuid)
    {
        $user = $request->user();
        $userId = (int) ($user->use_id ?? $user->id);

        $deleted = DiagramsModel::deleteByUuidAndOwner($uuid, $userId);

        if (!$deleted) {
            return response()->json([
                'success' => false,
                'message' => 'Diagramme introuvable ou accès refusé.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'message' => 'Diagramme supprimé.',
        ], 200);
    }
}
