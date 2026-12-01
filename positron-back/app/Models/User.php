<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens;

    protected $table = 'TOG_USERS';
    protected $primaryKey = 'use_id';
    public $timestamps = false;

    protected $fillable = [
        'use_id',
        'use_nom',
        'use_prenom',
        'use_email',
        'use_mot_de_passe',
        'use_role_id',
        'avatar_url',
    ];

    protected $hidden = [
        'use_mot_de_passe',
    ];

    public function getAuthPassword(): string
    {
        return $this->use_mot_de_passe;
    }

    public function projectsOwned(): HasMany
    {
        return $this->hasMany(Project::class, 'pro_owner_id', 'use_id');
    }

    public function projects(): BelongsToMany
    {
        return $this->belongsToMany(Project::class, 'TOG_PROJECT_MEMBERS', 'tpm_user_id', 'tpm_project_id')
            ->using(ProjectMember::class)
            ->withPivot('tpm_id', 'tpm_role_id', 'tpm_joined_at');
    }

    public function assignedTasks(): BelongsToMany
    {
        return $this->belongsToMany(Task::class, 'TOG_TASK_ASSIGNEES', 'tta_user_id', 'tta_task_id')
            ->withPivot('tta_id', 'tta_assignee_at');
    }

    public function preferences(): HasOne
    {
        return $this->hasOne(UserPreference::class, 'tup_user_id', 'use_id');
    }

    public function role(): BelongsTo
    {
        return $this->belongsTo(UserRole::class, 'use_role_id', 'rru_id');
    }

    public function getContributions()
    {
        return $this->projects()
            ->with(['status', 'access', 'owner.role'])
            ->wherePivot('tpm_role_id', '!=', 1)
            ->where('pro_statut_id', '!=', 4)
            ->orderBy('pro_date_fin', 'asc')
            ->get();
    }

    public function getOwnedProjects()
    {
        return $this->projectsOwned()
            ->with(['status', 'access', 'owner.role'])
            ->where('pro_statut_id', '!=', 4)
            ->orderBy('pro_date_fin', 'asc')
            ->get();
    }

    public function getAssignedTasks()
    {
        return $this->assignedTasks()
            ->with([
                'project',
                'sprint',
                'reporter.role',
                'status',
                'priority',
                'etiquettes',
            ])
            ->where('tas_statut_id', '!=', 4)
            ->orderBy('tas_date_fin', 'asc')
            ->get();
    }

    public function notifications(): HasMany
    {
        return $this->hasMany(Notification::class, 'not_user_id', 'use_id');
    }

    public function getUserNotifications()
    {
        return $this->notifications()
            ->with([
                'sender.role',
                'recipient.role',
                'recipient.preferences.langueRef',
                'types',
                'objectType',
            ])
            ->orderByDesc('not_created_at')
            ->get();
    }

    public function archiveAccount(): bool
    {
        return $this->update([
            'use_mot_de_passe' => '0',
            'use_role_id'      => 3,
            'use_email'        => null,
        ]);
    }
}
