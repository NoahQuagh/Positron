<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class NotificationObjType extends Model
{
    protected $table = 'TOG_TYPE_OBJ_NOTIF';
    protected $primaryKey = 'ton_id';
    public $timestamps = false;

    protected $fillable = ['ton_id', 'ton_label','ton_label_en'];
}
