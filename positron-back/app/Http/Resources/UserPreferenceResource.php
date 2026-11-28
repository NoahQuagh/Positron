<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserPreferenceResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->tup_user_id,
            'notification' => [
                'email'       => (bool) $this->tup_notif_email,
                'mention'     => (bool) $this->tup_mention_mention,
                'assignment' => (bool) $this->tup_notif_assignation,
                'comment' => (bool) $this->tup_notif_commentaire,
                'tasksAlert'       => (bool) $this->tup_tasks_alert,
            ],
            'theme' => [
                'id'    => $this->tup_theme_id,
                'label' => $this->theme ? $this->theme->rth_label : null,
            ],

            'language' => [
                'id'    => $this->tup_langue,
                'code' => $this->langueRef->lang_code,
                'label' => $this->langueRef ? $this->langueRef->lang_label : null,
            ],

            'accent' => [
                'id'    => $this->tup_accent_color,
                'color' => $this->accentColorRef->rac_color,
                'label' => $this->accentColorRef ? $this->accentColorRef->rac_label : null,
            ],
        ];
    }
}
