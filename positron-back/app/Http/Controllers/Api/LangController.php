<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\LangResource;
use App\Models\Langue;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class LangController extends Controller
{
    public function show()
    {
        $lang = Langue::all();

        return response()->json([
            'success' => true,
            'inout' => [
                'languages' => LangResource::collection($lang)
            ]
        ], 200);
    }
}
