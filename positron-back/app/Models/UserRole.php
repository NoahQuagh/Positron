<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class UserRole extends Model
{
    protected $table = 'TOG_REF_ROLE_USER';
    protected $primaryKey = 'rru_id';
    public $timestamps = false;

    protected $fillable = [
        'rru_id',
        'rru_label',
    ];
}
