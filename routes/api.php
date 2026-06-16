<?php

use App\Http\Controllers\Api\ClientController;
use App\Http\Controllers\Api\ImportController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/clients', [ClientController::class, 'index']);
    Route::get('/clients/stats', [ClientController::class, 'stats']);
    Route::get('/clients/export', [ClientController::class, 'export']);
    Route::get('/clients/{client}/group', [ClientController::class, 'group']);
    Route::post('/clients', [ClientController::class, 'store']);
    Route::delete('/clients/bulk', [ClientController::class, 'bulkDestroy']);
    Route::delete('/clients/duplicates', [ClientController::class, 'dedupe']);
    Route::put('/clients/{client}', [ClientController::class, 'update']);
    Route::delete('/clients/{client}', [ClientController::class, 'destroy']);

    Route::get('/imports', [ImportController::class, 'index']);
    Route::post('/clients/import', [ImportController::class, 'store']);
    Route::get('/imports/{import}/status', [ImportController::class, 'status']);
});
