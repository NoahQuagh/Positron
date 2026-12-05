<?php

use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\DB;

Broadcast::channel('diagram.{uuid}', function ($user, string$uuid) {
    $diagram = DB::table('STU_DIAGRAMS')->where('sdi_uuid',$uuid)->first();

    if (!$diagram) {
        return false;
    }

    $userId = (int) ($user->use_id ?? $user->id);

    $isOwner = (int) $diagram->sdi_owner_id ===$userId;
    $isInvited = DB::table('STU_DIAGRAM_COLLABORATORS')
        ->where('sdc_diagram_id', $diagram->sdi_id)
        ->where('sdc_user_id', $userId)
        ->exists();

    if (!$isOwner && !$isInvited) {
        return false;
    }

    return [
        'id'             => $userId,
        'firstName'      => $user->use_prenom ?? '',
        'lastName'       => $user->use_nom ?? '',
        'email'          => $user->use_email ?? '',
        'avatarFileName' => $user->use_avatar_url ?? $user->use_avatar ?? null,
        'color'          => '#3b82f6',
    ];
});
