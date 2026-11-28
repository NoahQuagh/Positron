<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SprintStatut extends Model
{
    protected $table = 'TOG_REF_STATUT_SPRINT';
    protected $primaryKey = 'rss_id';
    public $timestamps = false;

    protected $fillable = [
        'rss_id',
        'rss_label'
    ];
}


