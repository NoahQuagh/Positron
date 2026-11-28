<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AccentColor extends Model
{
    protected $table = 'TOG_REF_ACCENT_COLOR';
    protected $primaryKey = 'rac_id';
    public $timestamps = false;

    protected $fillable = ['rac_id','rac_color', 'rac_label'];
}
