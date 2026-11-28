<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class RessourceResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->ttr_id,
            'label'=> $this->ttr_nom,
            'icon'=> $this->ttr_icon,
        ];
    }
}
