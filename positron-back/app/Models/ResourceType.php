<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ResourceType extends Model
{
    protected $table = 'TOG_TYPE_RESSOURCE';
    protected $primaryKey = 'ttr_id';
    public $timestamps = false;

    protected $fillable = ['ttr_id', 'ttr_nom', 'ttr_icon'];
}
