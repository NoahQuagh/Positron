<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Comment extends Model
{
    protected $table = 'TOG_COMMENTS';
    protected $primaryKey = 'com_id';
    public $timestamps = false;

    protected $fillable = [
        'com_task_id',
        'com_user_id',
        'com_contenu',
    ];

    public function task(): BelongsTo
    {
        return $this->belongsTo(Task::class, 'com_task_id', 'tas_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'com_user_id', 'use_id');
    }
}
