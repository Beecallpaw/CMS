<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Import;
use App\Services\ClientImportService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;

class ImportController extends Controller
{
    /**
     * Paginated history of imports (most recent first).
     */
    public function index(Request $request): LengthAwarePaginator
    {
        return Import::query()
            ->latest()
            ->latest('id')
            ->paginate($request->integer('per_page', 15));
    }

    public function store(Request $request, ClientImportService $imports): JsonResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt', 'max:20480'],
        ]);

        $import = $imports->start($request->file('file'));

        return response()->json([
            'import_id' => $import->id,
            'status' => $import->status,
        ], 202);
    }

    public function status(Import $import): JsonResponse
    {
        return response()->json([
            'import_id' => $import->id,
            'filename' => $import->filename,
            'status' => $import->status,
            'total_rows' => $import->total_rows,
            'imported' => $import->imported,
            'failed' => $import->failed,
            'errors' => $import->errors ?? [],
            'created_at' => $import->created_at,
            'updated_at' => $import->updated_at,
        ]);
    }
}
