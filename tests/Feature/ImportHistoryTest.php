<?php

use App\Models\Import;
use App\Models\User;
use Inertia\Testing\AssertableInertia;

beforeEach(function () {
    $this->actingAs(User::factory()->create());
});

it('lists imports most recent first', function () {
    $older = Import::create(['filename' => 'old.csv', 'status' => Import::STATUS_COMPLETED]);
    $newer = Import::create(['filename' => 'new.csv', 'status' => Import::STATUS_COMPLETED]);

    $this->getJson('/api/imports')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.id', $newer->id)
        ->assertJsonPath('data.1.id', $older->id);
});

it('exposes stored row errors via the status endpoint', function () {
    $import = Import::create([
        'filename' => 'bad.csv',
        'status' => Import::STATUS_COMPLETED,
        'total_rows' => 2,
        'imported' => 1,
        'failed' => 1,
        'errors' => [['message' => 'The email field must be a valid email address.', 'count' => 1, 'rows' => [2]]],
    ]);

    $this->getJson("/api/imports/{$import->id}/status")
        ->assertOk()
        ->assertJsonPath('failed', 1)
        ->assertJsonPath('errors.0.message', 'The email field must be a valid email address.')
        ->assertJsonPath('errors.0.rows.0', 2);
});

it('requires authentication to list imports', function () {
    auth()->logout();

    $this->getJson('/api/imports')->assertUnauthorized();
});

it('renders the import detail page with the import id', function () {
    $import = Import::create(['filename' => 'clients.csv', 'status' => Import::STATUS_COMPLETED]);

    $this->get("/imports/{$import->id}")
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('imports/show')
            ->where('importId', $import->id)
        );
});

it('404s the detail page for a missing import', function () {
    $this->get('/imports/99999')->assertNotFound();
});
