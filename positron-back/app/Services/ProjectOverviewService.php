<?php

namespace App\Services;

use App\Http\Resources\UserResource;
use App\Models\Project;
use Carbon\Carbon;

class ProjectOverviewService
{
    public function buildOverview(Project $project): array
    {
        $now = Carbon::now();
        $sprints = $project->sprints;
        $tasks = $project->tasks;
        $members = $project->members;

        return [
            'stats' => [
                'sprint' => [
                    'active'    => $sprints->where('spr_statut_id', 2)->count(),
                    'completed' => $sprints->where('spr_statut_id', 3)->count(),
                    'progress' => $sprints->map(function ($sprint) use ($tasks) {
                        $sprintTasks = $tasks->where('tas_sprint_id', $sprint->spr_id);

                        return [
                            'id'       => $sprint->spr_id,
                            'name'           => $sprint->spr_nom,
                            'task' => [
                                'total'     => $sprintTasks->count(),
                                'completed' => $sprintTasks->where('tas_statut_id', 4)->count(),
                            ]
                        ];
                    })->values(),
                ],
                'task' => [
                    'total'      => $tasks->count(),
                    'todo'       => $tasks->where('tas_statut_id', 1)->count(),
                    'inProgress' => $tasks->where('tas_statut_id', 2)->count(),
                    'inReview'   => $tasks->where('tas_statut_id', 3)->count(),
                    'completed'  => $tasks->where('tas_statut_id', 4)->count(),
                    'late'       => $tasks->filter(function ($t) use ($now) {
                        return $t->tas_statut_id !== 4
                            && $t->tas_date_fin !== null
                            && Carbon::parse($t->tas_date_fin)->lt($now);
                    })->count(),
                    'priority' => [
                        'low'      => $tasks->where('tas_priorite_id', 1)->count(),
                        'normal'   => $tasks->where('tas_priorite_id', 2)->count(),
                        'high'     => $tasks->where('tas_priorite_id', 3)->count(),
                        'critical' => $tasks->where('tas_priorite_id', 4)->count(),
                    ],
                ],
                'members' => $members->map(function ($member) use ($tasks) {
                    $memberTasks = $tasks->filter(function ($task) use ($member) {
                        return $task->assignees->contains('use_id', $member->use_id);
                    });

                    return [
                        'member'     => new UserResource($member),
                        'todo'       => $memberTasks->where('tas_statut_id', 1)->count(),
                        'inProgress' => $memberTasks->where('tas_statut_id', 2)->count(),
                        'inReview'   => $memberTasks->where('tas_statut_id', 3)->count(),
                        'completed'  => $memberTasks->where('tas_statut_id', 4)->count(),
                    ];
                })->values(),
            ],


            'resources' => $project->resources->map(function ($res) {
                return [
                    'id' => $res->res_id,
                    'name' => $res->res_nom,
                    'icon' => $res->type?->ttr_icon,
                    'link' => $res->res_link,
                ];
            })->values(),
        ];
    }
}
