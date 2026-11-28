<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProjectResourceItem extends Model
{
    protected $table = 'TOG_PROJECT_RESSOURCES';
    protected $primaryKey = 'res_id';
    public $timestamps = false;

    protected $fillable = [
        'res_id',
        'res_project_id',
        'res_type_id',
        'res_nom',
        'res_link',
    ];

    public function type(): BelongsTo
    {
        return $this->belongsTo(ResourceType::class, 'res_type_id', 'ttr_id');
    }
}
