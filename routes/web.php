<?php

use App\Models\Import;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::inertia('/', 'welcome')->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::inertia('dashboard', 'dashboard')->name('dashboard');
    Route::get('imports/{import}', fn (Import $import) => Inertia::render('imports/show', [
        'importId' => $import->id,
    ]))->name('imports.show');
});

require __DIR__.'/settings.php';
