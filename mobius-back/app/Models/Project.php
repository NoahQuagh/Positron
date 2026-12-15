<?php

namespace App\Models;

use App\Http\Resources\ProjectResource;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Project extends Model
{
    protected $table = 'TOG_PROJECTS';
    protected $primaryKey = 'pro_id';
    public $timestamps = false;

    protected $fillable = [
        'pro_uuid',
        'pro_owner_id',
        'pro_nom',
        'pro_description',
        'pro_statut_id',
        'pro_date_debut',
        'pro_date_fin',
        'pro_acces_id',
    ];

    // Relations
    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'pro_owner_id', 'use_id');
    }

    public function members(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'TOG_PROJECT_MEMBERS', 'tpm_project_id', 'tpm_user_id')
            ->using(ProjectMember::class)
            ->withPivot('tpm_id', 'tpm_role_id', 'tpm_joined_at');
    }

    public function tasks(): HasMany
    {
        return $this->hasMany(Task::class, 'tas_project_id', 'pro_id');
    }

    public function sprints(): HasMany
    {
        return $this->hasMany(Sprint::class, 'spr_project_id', 'pro_id');
    }

    public function etiquettes(): HasMany
    {
        return $this->hasMany(Etiquette::class, 'eti_project_id', 'pro_id');
    }

    public function resources(): HasMany
    {
        return $this->hasMany(ProjectResourceItem::class, 'res_project_id', 'pro_id');
    }

    public function status(): BelongsTo
    {
        return $this->belongsTo(ProjectStatus::class, 'pro_statut_id', 'rsp_id');
    }

    public function access(): BelongsTo
    {
        return $this->belongsTo(ProjectAccess::class, 'pro_acces_id', 'tap_id');
    }

    public function archive(): bool
    {
        return $this->update([
            'pro_statut_id' => 4,
        ]);
    }
}
