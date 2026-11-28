<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Task extends Model
{
    protected $table = 'TOG_TASKS';
    protected $primaryKey = 'tas_id';

    public $timestamps = false;

    protected $fillable = [
        'tas_id',
        'tas_project_id',
        'tas_sprint_id',
        'tas_reporter_id',
        'tas_titre',
        'tas_description',
        'tas_statut_id',
        'tas_priorite_id',
        'tas_date_debut',
        'tas_date_fin',
        'tas_color',
    ];

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class, 'tas_project_id', 'pro_id');
    }

    public function sprint(): BelongsTo
    {
        return $this->belongsTo(Sprint::class, 'tas_sprint_id', 'spr_id');
    }

    public function reporter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'tas_reporter_id', 'use_id');
    }

    public function assignees(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'TOG_TASK_ASSIGNEES', 'tta_task_id', 'tta_user_id')
            ->withPivot('tta_id', 'tta_assignee_at');
    }

    public function etiquettes(): BelongsToMany
    {
        return $this->belongsToMany(Etiquette::class, 'TOG_TASK_ETIQUETTES', 'tte_task_id', 'tte_eti_id');
    }

    public function tags(): BelongsToMany
    {
        return $this->belongsToMany(Tag::class, 'TOG_TASK_TAGS', 'ttt_task_id', 'ttt_tag_id');
    }

    public function comments(): HasMany
    {
        return $this->hasMany(Comment::class, 'com_task_id', 'tas_id');
    }

    public function status(): BelongsTo
    {
        return $this->belongsTo(TaskStatus::class, 'tas_statut_id', 'rst_id');
    }

    public function priority(): BelongsTo
    {
        return $this->belongsTo(Priority::class, 'tas_priorite_id', 'rpr_id');
    }
}
