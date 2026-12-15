<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class NotificationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $isEnglish = $this->isEnglish();

        return [
            'id'        => $this->not_id,
            'isRead'    => (bool) $this->not_lu,
            'created_at' => $this->not_created_at,
            'message'   => $this->buildMessage(),

            'types' => [
                'id'    => $this->not_type_id,
                'label' => $this->type?->rtn_label,
            ],

            'target' => [
                'id'    => $this->not_objet_id,
                'label' => $isEnglish
                    ? ($this->objectType?->ton_label_en ?? $this->objectType?->ton_label)
                    : $this->objectType?->ton_label,
                'name'      => $this->not_nom_objet,
            ],

            'sender' => new UserResource($this->whenLoaded('sender')),

            'recipient' => new UserResource($this->whenLoaded('recipient')),
        ];
    }

    /**
     * Détermine si la langue préférée du destinataire est l'anglais
     */
    private function isEnglish(): bool
    {
        $prefs = $this->recipient?->preferences;
        $langLabel = mb_strtolower($prefs?->langueRef?->rla_label ?? '');

        return ($prefs?->tup_langue === 2)
            || str_contains($langLabel, 'en')
            || str_contains($langLabel, 'anglais');
    }

    private function buildMessage(): string
    {
        $prefs = $this->recipient?->preferences;
        $langLabel = mb_strtolower($prefs?->langueRef?->rla_label ?? '');

        $isEnglish = ($prefs?->tup_langue === 2)
            || str_contains($langLabel, 'en')
            || str_contains($langLabel, 'anglais');

        $senderName = $this->sender
            ? trim($this->sender->use_prenom . ' ' . $this->sender->use_nom)
            : ($isEnglish ? 'A user' : 'Un utilisateur');

        $action = $isEnglish
            ? match ($this->not_type_id) {
                1 => 'mentioned you on',
                2 => 'assigned you to',
                3 => 'commented on',
                4 => 'updated',
                default => 'interacted with',
            }
            : match ($this->not_type_id) {
                1 => 'vous a mentionné sur',
                2 => 'vous a assigné',
                3 => 'a commenté',
                4 => 'a mis à jour',
                default => $this->type?->rtn_label ?? 'a interagi avec',
            };

        if ($isEnglish) {
            $rawObjectLabel = $this->objectType?->ton_label_en ?? $this->objectType?->ton_label;
            $objectLabel = $rawObjectLabel ? mb_strtolower($rawObjectLabel) : 'the item';
        } else {
            $objectLabel = $this->objectType?->ton_label
                ? mb_strtolower($this->objectType->ton_label)
                : 'l\'élément';
        }

        $objectName = $this->not_nom_objet ? " : {$this->not_nom_objet}" : '';

        return trim("{$senderName} {$action} {$objectLabel}{$objectName}");
    }

    /**
     * Formate l'URL front-end React
     */
    private function buildUrl()
    {
        //TODO générateur d'url du message
    }
}
