<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Priority extends Model
{
    protected $table = 'TOG_REF_PRIORITE';
    protected $primaryKey = 'rpr_id';
    public $timestamps = false;

    protected $fillable = [
        'rpr_id',
        'rpr_label',
    ];
}
