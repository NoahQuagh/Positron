<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ThemeResource;
use App\Models\Theme;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class ThemeController extends Controller
{
    public function show()
    {
        $lang = Theme::all();

        return response()->json([
            'success' => true,
            'inout' => [
                'languages' => ThemeResource::collection($lang)
            ]
        ], 200);
    }
}

