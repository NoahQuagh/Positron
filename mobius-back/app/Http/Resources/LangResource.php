<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class LangResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->lang_id,
            'code'=> $this->lang_code,
            'label'=> $this->lang_label,
        ];
    }
}
