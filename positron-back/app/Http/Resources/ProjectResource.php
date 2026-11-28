<?php

namespace App\Http\Resources;

use App\Services\ProjectOverviewService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProjectResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'project' => [
                'id' => $this->pro_id,
                'uuid' => $this->pro_uuid,
                'name' => $this->pro_nom,
                'description' => $this->pro_description,
                'start_at' => $this->pro_date_debut,
                'end_at' => $this->pro_date_fin,

                'status' => [
                    'id'    => $this->pro_statut_id,
                    'label' => $this->status ? $this->status->rsp_label : null,
                ],

                'access' => [
                    'id'    => $this->pro_acces_id,
                    'label' => $this->access ? $this->access->tap_label : null,
                ],

                'owner' => new UserResource($this->whenLoaded('owner')),
                'members' => UserResource::collection($this->whenLoaded('members')),
                'sprints' => SprintResource::collection($this->whenLoaded('sprints')),
                'tasks' => TaskResource::collection($this->whenLoaded('tasks')),
                'overview' => $this->when(
                    $this->relationLoaded('tasks') && $this->relationLoaded('sprints') && $this->relationLoaded('members'),
                    fn () => app(ProjectOverviewService::class)->buildOverview($this->resource)
                ),
            ]
        ];
    }
}
