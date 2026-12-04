<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class DiagramsModel extends Model
{
    protected $table = 'STU_DIAGRAMS';
    protected $primaryKey = 'sdi_id';
    public $timestamps = false;

    protected $fillable = [
        'sdi_uuid',
        'sdi_owner_id',
        'sdi_title',
        'sdi_description',
        'sdi_diagram_type_id',
        'sdi_diagram',
        'sdi_is_public',
        'sdi_version',
        'created_at',
        'updated_at',
    ];

    protected $casts = [
        'sdi_diagram'   => 'array',
        'sdi_is_public' => 'boolean',
        'sdi_version'   => 'integer',
    ];

    /**
     * Recherche un diagramme par son UUID (et vérifie optionnellement le propriétaire).
     */
    public function findByUuid(string $uuid): ?self
    {
        $query = $this->where('sdi_uuid', $uuid);
        return $query->first();
    }

    /**
     * Crée et insère un nouveau diagramme en base.
     */
    public function newDiagram(int $ownerId, array $data): self
    {
        $now = now();

        return self::create([
            'sdi_uuid'            => $data['sdi_uuid'] ?? (string) Str::uuid(),
            'sdi_owner_id'        => $ownerId,
            'sdi_title'           => $data['sdi_title'] ?? 'Sans titre',
            'sdi_description'     => $data['sdi_description'] ?? null,
            'sdi_diagram_type_id' => $data['sdi_diagram_type_id'] ?? 1,
            'sdi_diagram'         => $data['sdi_diagram'] ?? [],
            'sdi_is_public'       => $data['sdi_is_public'] ?? false,
            'sdi_version'         => 1,
            'created_at'          => $now,
            'updated_at'          => $now,
        ]);
    }

    public function updateDiagram(string $uuid, int $userId, array $data): ?self
    {
        $diagram = $this->where('sdi_uuid', $uuid)
            ->where(function ($q) use ($userId) {
                $q->where('sdi_owner_id', $userId)
                    ->orWhere('sdi_is_public', true);
            })
            ->first();

        if (!$diagram) {
            return null;
        }

        $diagram->update([
            'sdi_title'       => $data['sdi_title'] ?? $diagram->sdi_title,
            'sdi_description' => array_key_exists('sdi_description', $data)
                ? $data['sdi_description']
                : $diagram->sdi_description,
            'sdi_diagram'     => $data['sdi_diagram'] ?? $diagram->sdi_diagram,
            'sdi_is_public'   => $data['sdi_is_public'] ?? $diagram->sdi_is_public,
            'sdi_version'     => $diagram->sdi_version + 1,
            'updated_at'      => now(),
        ]);

        return $diagram->fresh();
    }

}
