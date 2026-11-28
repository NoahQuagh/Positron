<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class NotificationType extends Model
{
    protected $table = 'TOG_REF_TYPE_NOTIF';
    protected $primaryKey = 'rtn_id';
    public $timestamps = false;

    protected $fillable = ['rtn_id', 'rtn_label'];
}
