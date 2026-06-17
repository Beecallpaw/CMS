<?php

namespace App\Services;

use App\Jobs\ProcessCsvJob;
use App\Models\Import;
use Illuminate\Http\UploadedFile;

class ClientImportService
{
    /**
     * Store the uploaded CSV, create a tracking record, and queue it for processing.
     */
    public function start(UploadedFile $file): Import
    {
        $disk = (string) config('imports.disk');
        $path = $file->store('imports', $disk);

        $import = Import::create([
            'filename' => $file->getClientOriginalName(),
            'status' => Import::STATUS_PENDING,
        ]);

        ProcessCsvJob::dispatch($import, $disk, $path);

        return $import;
    }
}
