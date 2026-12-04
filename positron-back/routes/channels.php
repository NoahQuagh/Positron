<?php

use App\Models\DiagramsModel;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('diagram.{uuid}', function ($user, string $uuid) {
    $diagram = (new DiagramsModel())->findByUuid($uuid);

    if (!$diagram) {
        return false;
    }

    $userId = $user->use_id ?? $user->id;

    // Autorise le propriétaire ou si le diagramme est public / partagé
    if ($diagram->sdi_owner_id !== $userId && !$diagram->sdi_is_public) {
        return false;
    }

    $firstName = $user->use_first_name ?? $user->first_name ?? '';
    $lastName  = $user->use_last_name ?? $user->last_name ?? '';
    $email     = $user->use_mail ?? $user->email ?? 'Utilisateur ' . $userId;

    return [
        'id'    => (string) $userId,
        'name'  => trim("$firstName $lastName") ?: $email,
        'color' => '#' . substr(md5((string) $userId), 0, 6),
    ];
});
