<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Notification extends Model
{
    protected $table = 'TOG_NOTIFICATIONS';
    protected $primaryKey = 'not_id';
    public $timestamps = false;

    protected $fillable = [
        'not_id',
        'not_user_id',
        'not_type_id',
        'not_message',
        'not_lu',
        'not_created_at',
        'not_user_origin_id',
        'not_objet_id',
        'not_nom_objet',
    ];

    // Destinataire de la notification
    public function recipient(): BelongsTo
    {
        return $this->belongsTo(User::class, 'not_user_id', 'use_id');
    }

    // Émetteur (celui qui déclenche la notification)
    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'not_user_origin_id', 'use_id');
    }

    // Type d'action (TOG_REF_TYPE_NOTIF : mention, assignation, commentaire...)
    public function type(): BelongsTo
    {
        return $this->belongsTo(NotificationType::class, 'not_type_id', 'rtn_id');
    }

    // Type d'objet ciblé (TOG_TYPE_OBJ_NOTIF : projet, tâche, sprint...)
    public function objectType(): BelongsTo
    {
        return $this->belongsTo(NotificationObjType::class, 'not_objet_id', 'ton_id');
    }
}
