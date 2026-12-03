<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\RessourceResource;
use App\Models\ResourceType;

class RessourceController extends Controller
{
    public function show()
    {
        $res = ResourceType::all();

        return response()->json([
            'success' => true,
            'inout' => [
                'ressource' => RessourceResource::collection($res)
            ]
        ], 200);
    }
}
