<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Carbon;

class TaskResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->tas_id,
            'sprintId' => $this->tas_sprint_id,
            'reporter'    => new UserResource($this->whenLoaded('reporter')),
            'project' => $this->whenLoaded('project', function () {
                return [
                    'id'   => $this->project->pro_id,
                    'uuid' => $this->project->pro_uuid,
                    'name' => $this->project->pro_nom,
                ];
            }),
            'isLate'      => $this->tas_date_fin
                ? Carbon::parse($this->tas_date_fin)->isPast() && $this->tas_statut_id !== 4
                : false,
            'title' => $this->tas_titre,
            'description' => $this->tas_description,
            'status' => [
                'id'    => $this->tas_statut_id,
                'label'      => $this->status->rst_label,
            ],
            'priority' => [
                'id'  => $this->tas_priorite_id,
                'label'    => $this->priority->rpr_label,
            ],
            'start_at' => $this->tas_date_debut,
            'end_at' => $this->tas_date_fin,
            'created_at' => $this->tas_created_at,
            'updated_at' => $this->tas_updated_at,
            'color' => $this->tas_color,

            'tags'  => EtiquetteResource::collection($this->whenLoaded('etiquettes')),

            'assigned'   => UserResource::collection($this->whenLoaded('assignees')),
        ];
    }
}
