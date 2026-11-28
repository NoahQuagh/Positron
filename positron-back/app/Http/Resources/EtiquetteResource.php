<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class EtiquetteResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'        => $this->eti_id,
            'label'     => $this->eti_label,
            'color'  => $this->eti_couleur,
        ];
    }
}
