<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\ClientExportService;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ClientController extends Controller
{
    /**
     * Stream a filtered CSV export of clients.
     */
    public function export(Request $request, ClientExportService $exporter): StreamedResponse
    {
        $validated = $request->validate([
            'ids' => ['sometimes', 'array'],
            'ids.*' => ['integer'],
        ]);

        return $exporter->download(
            $request->string('filter')->toString(),
            $request->string('search')->toString(),
            $validated['ids'] ?? null,
        );
    }
}
