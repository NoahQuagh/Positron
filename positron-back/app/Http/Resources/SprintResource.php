<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SprintResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->spr_id,
            'name'=> $this->spr_nom,
            'status' => [
                'id'=> $this->spr_statut_id,
                'label' => $this->statut->rss_label,
            ],
            'start_at'=> $this->spr_date_debut,
            'end_at'=> $this->spr_date_fin,
            'color'=> $this->spr_color,
        ];
    }
}
