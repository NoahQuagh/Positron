<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Sprint extends Model
{
    protected $table = 'TOG_SPRINTS';
    protected $primaryKey = 'spr_id';
    public $timestamps = false;

    protected $fillable = [
        'spr_project_id',
        'spr_nom',
        'spr_statut_id',
        'spr_date_debut',
        'spr_date_fin',
        'spr_color',
    ];

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class, 'spr_project_id', 'pro_id');
    }

    public function tasks(): HasMany
    {
        return $this->hasMany(Task::class, 'tas_sprint_id', 'spr_id');
    }

    public function statut(): BelongsTo
    {
        return $this->belongsTo(SprintStatut::class, 'spr_statut_id', 'rss_id');
    }
}
