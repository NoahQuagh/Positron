<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProjectAccess extends Model
{
    protected $table = 'TOG_TYPE_ACCES_PROJET';
    protected $primaryKey = 'tap_id';
    public $timestamps = false;

    protected $fillable = [
        'tap_id',
        'tap_label',
    ];
}
