<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserPreference extends Model
{
    protected $table = 'TOG_USER_PREFERENCES';
    protected $primaryKey = 'tup_user_id';
    public $timestamps = false;

    protected $fillable = [
        'tup_user_id',
        'tup_theme_id',
        'tup_notif_email',
        'tup_mention_mention',
        'tup_notif_assignation',
        'tup_notif_commentaire',
        'tup_langue',
        'tup_tasks_alert',
        'tup_accent_color'
    ];

    public function theme(): BelongsTo
    {
        return $this->belongsTo(Theme::class, 'tup_theme_id', 'rth_id');
    }

    public function langueRef(): BelongsTo
    {
        return $this->belongsTo(Langue::class, 'tup_langue', 'lang_id');
    }

    public function accentColorRef(): BelongsTo
    {
        return $this->belongsTo(AccentColor::class, 'tup_accent_color', 'rac_id');
    }
}
