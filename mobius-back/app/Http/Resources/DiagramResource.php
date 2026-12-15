<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class DiagramResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $user = $request->user();
        $userId = $user ? (int) ($user->use_id ?? $user->id) : null;

        return [
            'id'          => $this->sdi_id,
            'uuid'        => $this->sdi_uuid,
            'owner_id'    => (int) $this->sdi_owner_id,
            'is_owner'    => isset($this->is_owner)
                ? (bool) $this->is_owner
                : ($userId !== null && (int) $this->sdi_owner_id === $userId),
            'title'       => $this->sdi_title,
            'description' => $this->sdi_description,
            'type' => [
                'id'   => (int) $this->sdi_diagram_type_id,
                'name' => $this->type_name ? trim($this->type_name) : null,
                'code' => $this->type_code ? trim($this->type_code) : null,
                'icon' => $this->type_icon ? trim($this->type_icon) : null,
            ],
            'diagram'     => $this->when(
                array_key_exists('sdi_diagram', $this->resource->getAttributes()),
                $this->sdi_diagram
            ),
            'is_public'   => (bool) $this->sdi_is_public,
            'version'     => $this->sdi_version,
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
