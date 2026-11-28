<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\Pivot;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProjectMember extends Pivot
{
    protected $table = 'TOG_PROJECT_MEMBERS';
    protected $primaryKey = 'tpm_id';
    public $timestamps = false;

    protected $fillable = [
        'tpm_id',
        'tpm_project_id',
        'tpm_user_id',
        'tpm_role_id',//TODO avoir aussi le libelle du role
        'tpm_joined_at',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'tpm_user_id', 'use_id');
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class, 'tpm_project_id', 'pro_id');
    }

    public function role(): BelongsTo
    {
        return $this->belongsTo(ProjectRole::class, 'tpm_role_id', 'rrp_id');
    }
}
