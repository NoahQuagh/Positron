<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class DiagramCollaboratorController extends Controller
{
    private function getAvatarColumn(): ?string
    {
        foreach (['use_avatar', 'use_avatar_url', 'use_photo', 'avatar'] as $col) {
            if (Schema::hasColumn('TOG_USERS', $col)) {
                return $col;
            }
        }
        return null;
    }

    public function index(Request $request, string $uuid)
    {
        $diagram = DB::table('STU_DIAGRAMS')->where('sdi_uuid', $uuid)->first();
        if (!$diagram) {
            return response()->json(['success' => false, 'message' => 'Diagramme introuvable.'], 404);
        }

        $userId = (int) ($request->user()->use_id ?? $request->user()->id);
        $isOwner = (int) $diagram->sdi_owner_id === $userId;

        $collabEntry = DB::table('STU_DIAGRAM_COLLABORATORS')
            ->where('sdc_diagram_id', $diagram->sdi_id)
            ->where('sdc_user_id', $userId)
            ->first();

        if (!$isOwner && !$collabEntry) {
            return response()->json(['success' => false, 'message' => 'Accès refusé à ce diagramme.'], 403);
        }

        $avatarCol = $this->getAvatarColumn();

        $selectFields = [
            'u.use_id as id',
            'u.use_prenom as firstName',
            'u.use_nom as lastName',
            'u.use_email as email',
            $avatarCol ? "u.{$avatarCol} as avatarFileName" : DB::raw('NULL as avatarFileName'),
            'sdc.sdc_role as roleId',
            'r.srd_label as role',
        ];

        $collaborators = DB::table('STU_DIAGRAM_COLLABORATORS as sdc')
            ->join('TOG_USERS as u', 'u.use_id', '=', 'sdc.sdc_user_id')
            ->leftJoin('STU_ROLE_DIAGRAMS as r', 'r.srd_id', '=', 'sdc.sdc_role')
            ->where('sdc.sdc_diagram_id', $diagram->sdi_id)
            ->select($selectFields)
            ->orderBy('sdc.added_at', 'asc')
            ->get();

        $roles = DB::table('STU_ROLE_DIAGRAMS')
            ->select('srd_id as id', 'srd_label as label')
            ->get();

        return response()->json([
            'success' => true,
            'data' => [
                'isOwner'       => $isOwner,
                'collaborators' => $collaborators,
                'roles'         => $roles,
            ],
        ]);
    }

    public function store(Request $request, string $uuid)
    {
        $request->validate([
            'email'   => 'required|email',
            'role_id' => 'nullable|integer|exists:STU_ROLE_DIAGRAMS,srd_id',
        ]);

        $diagram = DB::table('STU_DIAGRAMS')->where('sdi_uuid', $uuid)->first();
        if (!$diagram) {
            return response()->json(['success' => false, 'message' => 'Diagramme introuvable.'], 404);
        }

        $currentUserId = (int) ($request->user()->use_id ?? $request->user()->id);
        if ((int) $diagram->sdi_owner_id !== $currentUserId) {
            return response()->json(['success' => false, 'message' => 'Seul le propriétaire peut inviter des collaborateurs.'], 403);
        }

        $targetUser = DB::table('TOG_USERS')
            ->where('use_email', $request->input('email'))
            ->first();

        if (!$targetUser) {
            return response()->json(['success' => false, 'message' => 'Aucun utilisateur trouvé avec cet e-mail.'], 404);
        }

        $targetId = (int) $targetUser->use_id;
        if ($targetId === (int) $diagram->sdi_owner_id) {
            return response()->json(['success' => false, 'message' => 'Vous êtes déjà le propriétaire de ce diagramme.'], 422);
        }

        $roleId = $request->input('role_id')
            ?? DB::table('STU_ROLE_DIAGRAMS')->orderBy('srd_id')->value('srd_id');

        if (!$roleId) {
            return response()->json(['success' => false, 'message' => 'Aucun rôle configuré dans STU_ROLE_DIAGRAMS.'], 500);
        }

        $existing = DB::table('STU_DIAGRAM_COLLABORATORS')
            ->where('sdc_diagram_id', $diagram->sdi_id)
            ->where('sdc_user_id', $targetId)
            ->first();

        if ($existing) {
            DB::table('STU_DIAGRAM_COLLABORATORS')
                ->where('sdc_id', $existing->sdc_id)
                ->update(['sdc_role' => $roleId]);
        } else {
            DB::table('STU_DIAGRAM_COLLABORATORS')->insert([
                'sdc_diagram_id' => $diagram->sdi_id,
                'sdc_user_id'    => $targetId,
                'sdc_role'       => $roleId,
            ]);
        }

        $roleLabel = DB::table('STU_ROLE_DIAGRAMS')
            ->where('srd_id', $roleId)
            ->value('srd_label');

        $avatarCol = $this->getAvatarColumn();

        return response()->json([
            'success' => true,
            'data' => [
                'id'             => $targetId,
                'firstName'      => $targetUser->use_prenom ?? '',
                'lastName'       => $targetUser->use_nom ?? '',
                'email'          => $targetUser->use_email,
                'avatarFileName' => $avatarCol ? ($targetUser->{$avatarCol} ?? null) : null,
                'roleId'         => (int) $roleId,
                'role'           => $roleLabel ?? 'Collaborateur',
            ],
        ]);
    }

    public function destroy(Request $request, string $uuid, int $userId)
    {
        $diagram = DB::table('STU_DIAGRAMS')->where('sdi_uuid', $uuid)->first();
        if (!$diagram) {
            return response()->json(['success' => false, 'message' => 'Diagramme introuvable.'], 404);
        }

        $currentUserId = (int) ($request->user()->use_id ?? $request->user()->id);
        if ((int) $diagram->sdi_owner_id !== $currentUserId) {
            return response()->json(['success' => false, 'message' => 'Action non autorisée.'], 403);
        }

        DB::table('STU_DIAGRAM_COLLABORATORS')
            ->where('sdc_diagram_id', $diagram->sdi_id)
            ->where('sdc_user_id', $userId)
            ->delete();

        return response()->json(['success' => true]);
    }
}
