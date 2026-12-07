<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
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
        'sdi_version'   => 'float',
        'created_at'    => 'datetime',
        'updated_at'    => 'datetime',
    ];

    public function findByUuid(string $uuid): ?self
    {
        return self::query()
            ->leftJoin('STU_TYPE_DIAGRAMS as std', 'std.std_id', '=', 'STU_DIAGRAMS.sdi_diagram_type_id')
            ->where('sdi_uuid', $uuid)
            ->select(
                'STU_DIAGRAMS.*',
                'std.std_label as type_code',
                'std.std_label_long as type_name',
                'std.std_icon as type_icon',
            )
            ->first();
    }

    public function isOwner(int $userId): bool
    {
        return (int) $this->sdi_owner_id === $userId;
    }

    public function isCollaborator(int $userId): bool
    {
        return DB::table('STU_DIAGRAM_COLLABORATORS')
            ->where('sdc_diagram_id', $this->sdi_id)
            ->where('sdc_user_id', $userId)
            ->exists();
    }

    public function canView(int $userId): bool
    {
        return $this->isOwner($userId)
            || $this->isCollaborator($userId)
            || (bool) $this->sdi_is_public;
    }

    public function canEdit(int $userId): bool
    {
        return $this->isOwner($userId) || $this->isCollaborator($userId);
    }

    /**
     * Liste les diagrammes d'un utilisateur (propriétaire + partagés) avec jointure sur STU_TYPE_DIAGRAMS.
     */
    public static function getForUser(int $userId): Collection
    {
        $sharedDiagramIds = DB::table('STU_DIAGRAM_COLLABORATORS')
            ->where('sdc_user_id', $userId)
            ->pluck('sdc_diagram_id');

        return self::query()
            ->leftJoin('STU_TYPE_DIAGRAMS as std', 'std.std_id', '=', 'STU_DIAGRAMS.sdi_diagram_type_id')
            ->where(function ($query) use ($userId, $sharedDiagramIds) {
                $query->where('STU_DIAGRAMS.sdi_owner_id', $userId)
                    ->orWhereIn('STU_DIAGRAMS.sdi_id', $sharedDiagramIds);
            })
            ->orderByDesc('STU_DIAGRAMS.updated_at')
            ->get([
                'STU_DIAGRAMS.sdi_id',
                'STU_DIAGRAMS.sdi_uuid',
                'STU_DIAGRAMS.sdi_owner_id',
                'STU_DIAGRAMS.sdi_title',
                'STU_DIAGRAMS.sdi_description',
                'STU_DIAGRAMS.sdi_diagram_type_id',
                'STU_DIAGRAMS.sdi_is_public',
                'STU_DIAGRAMS.sdi_version',
                'STU_DIAGRAMS.created_at',
                'STU_DIAGRAMS.updated_at',
                'std.std_label as type_code',
                'std.std_label_long as type_name',
                'std.std_icon as type_icon',
            ])
            ->map(function (self $diagram) use ($userId) {
                $diagram->is_owner = $diagram->isOwner($userId);
                return $diagram;
            });
    }

    /**
     * Crée et insère un nouveau diagramme en base.
     */
    public function newDiagram(int $ownerId, array $data): self
    {
        $now = now();

        $created = self::create([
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

        return $this->findByUuid($created->sdi_uuid) ?? $created;
    }

    /**
     * Met à jour un diagramme existant.
     */
    public function updateDiagram(string $uuid, int $ownerId, array $data): ?self
    {
        $diagram = self::where('sdi_uuid', $uuid)
            ->where('sdi_owner_id', $ownerId)
            ->first();

        if (!$diagram) {
            return null;
        }

        $diagram->update([
            'sdi_title'           => $data['sdi_title'] ?? $diagram->sdi_title,
            'sdi_description'     => array_key_exists('sdi_description', $data)
                ? $data['sdi_description']
                : $diagram->sdi_description,
            'sdi_diagram_type_id' => $data['sdi_diagram_type_id'] ?? $diagram->sdi_diagram_type_id,
            'sdi_diagram'         => $data['sdi_diagram'] ?? $diagram->sdi_diagram,
            'sdi_is_public'       => $data['sdi_is_public'] ?? $diagram->sdi_is_public,
            'sdi_version'         => round((float) $diagram->sdi_version + 0.1, 1),
            'updated_at'          => now(),
        ]);

        return $this->findByUuid($uuid);
    }

    /**
     * Supprime un diagramme uniquement si l'utilisateur en est propriétaire.
     */
    public static function deleteByUuidAndOwner(string $uuid, int $ownerId): bool
    {
        $diagram = self::where('sdi_uuid', $uuid)
            ->where('sdi_owner_id', $ownerId)
            ->first();

        if (!$diagram) {
            return false;
        }

        return (bool) $diagram->delete();
    }

    public static function titleExistsForOwner(int $ownerId, string $title, ?string $excludeUuid = null): bool
    {
        $query = self::where('sdi_owner_id', $ownerId)
            ->where('sdi_title', $title);

        if ($excludeUuid !== null) {
            $query->where('sdi_uuid', '!=', $excludeUuid);
        }

        return $query->exists();
    }

    public static function resolveUniqueTitle(int $ownerId, string $baseTitle, ?string $excludeUuid = null): string
    {
        $title = trim($baseTitle) ?: 'Sans titre';
        $candidate = $title;
        $counter = 2;

        while (self::titleExistsForOwner($ownerId, $candidate, $excludeUuid)) {
            $candidate = "{$title} ({$counter})";
            $counter++;
        }

        return $candidate;
    }
}
