<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProjectStatus extends Model
{
    protected $table = 'TOG_REF_STATUT_PROJET';
    protected $primaryKey = 'rsp_id';
    public $timestamps = false;

    protected $fillable = [
        'rsp_id',
        'rsp_label',
    ];
}
