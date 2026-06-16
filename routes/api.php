<?php

use App\Http\Controllers\Api\ClientController;
use App\Http\Controllers\Api\ImportController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/clients/export', [ClientController::class, 'export']);

    Route::post('/clients/import', [ImportController::class, 'store']);
    Route::get('/imports/{import}/status', [ImportController::class, 'status']);
});
