<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TaskStatus extends Model
{
    protected $table = 'TOG_REF_STATUT_TACHE';
    protected $primaryKey = 'rst_id';
    public $timestamps = false;

    protected $fillable = [
        'rst_id',
        'rst_label',
    ];
}
