<?php

namespace App\Http\Resources;

use App\Models\ProjectMember;
use App\Models\ProjectRole;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'user' => [
                'id' => $this->use_id,
                'lastName' => $this->use_nom,
                'firstName' => $this->use_prenom,
                'avatarFileName' => $this->avatar_url,
                'email' => $this->use_email,
                'role' => $this->whenLoaded('role', function () {
                    return $this->role ? [
                        'id'    => $this->role->rru_id,
                        'label' => $this->role->rru_label,
                    ] : null;
                }),
                'preferences' => new UserPreferenceResource($this->whenLoaded('preferences')),
            ],


            $this->mergeWhen($this->pivot && isset($this->pivot->tpm_role_id), function () {
                $projectRoleLabel = null;
                if ($this->pivot instanceof ProjectMember && $this->pivot->relationLoaded('role')) {
                    $projectRoleLabel = $this->pivot->role ? $this->pivot->role->rrp_label : null;
                } else {
                    $roleModel = ProjectRole::find($this->pivot->tpm_role_id);
                    $projectRoleLabel = $roleModel ? $roleModel->rrp_label : null;
                }

                return [
                    'id' => $this->pivot->tpm_id,
                    'role'     => [
                        'id'    => $this->pivot->tpm_role_id,
                        'label' => $projectRoleLabel,
                    ],
                    'joined_at'        => $this->pivot->tpm_joined_at,
                ];
            }),

            $this->mergeWhen($this->pivot && isset($this->pivot->tta_assignee_at), function () {
                return [
                    'id' => $this->pivot->tta_id,
                    'assigned_at' => $this->pivot->tta_assignee_at,
                ];
            }),
        ];
    }
}
