<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Theme extends Model
{
    protected $table = 'TOG_REF_THEME';
    protected $primaryKey = 'rth_id';
    public $timestamps = false;

    protected $fillable = ['rth_id', 'rth_label'];
}
