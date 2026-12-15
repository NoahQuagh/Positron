<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProjectRole extends Model
{
    protected $table = 'TOG_REF_ROLE_PROJET';
    protected $primaryKey = 'rrp_id';
    public $timestamps = false;

    protected $fillable = [
        'rrp_id',
        'rrp_label',
    ];
}
