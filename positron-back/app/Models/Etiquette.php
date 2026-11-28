<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Etiquette extends Model
{
    protected $table = 'TOG_ETIQUETTES';
    protected $primaryKey = 'eti_id';
    public $timestamps = false;

    protected $fillable = [
        'eti_id',
        'eti_project_id',
        'eti_label',
        'eti_couleur',
    ];

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class, 'eti_project_id', 'pro_id');
    }
}
