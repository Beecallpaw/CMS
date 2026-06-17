<?php

use App\Models\Client;
use App\Models\Import;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Storage::fake('local');
    $this->actingAs(User::factory()->create());
});

it('imports valid rows from a csv', function () {
    $csv = "company_name,email,phone_number\nAcme,a@b.com,1234567890\nBeta,b@c.com,0987654321\n";
    $file = UploadedFile::fake()->createWithContent('clients.csv', $csv);

    $response = $this->postJson('/api/clients/import', ['file' => $file]);

    $response->assertStatus(202)->assertJsonStructure(['import_id', 'status']);

    expect(Client::count())->toBe(2);
    expect(Client::where('company_name', 'Acme')->where('email', 'a@b.com')->exists())->toBeTrue();
});

it('reports invalid rows without failing the whole import', function () {
    $csv = "company_name,email,phone_number\nAcme,a@b.com,1234567890\n,bad-email,123abc\n";
    $file = UploadedFile::fake()->createWithContent('clients.csv', $csv);

    $importId = $this->postJson('/api/clients/import', ['file' => $file])->json('import_id');

    $status = $this->getJson("/api/imports/{$importId}/status")->json();

    expect($status['status'])->toBe(Import::STATUS_COMPLETED);
    expect($status['total_rows'])->toBe(2);
    expect($status['imported'])->toBe(1);
    expect($status['failed'])->toBe(1);
    expect($status['errors'])->not->toBeEmpty();
    expect($status['errors'][0])->toHaveKeys(['message', 'count', 'rows']);
    $rows = collect($status['errors'])->pluck('rows')->flatten()->unique()->values()->all();
    expect($rows)->toBe([3]);
});

it('groups repeated errors by message instead of repeating them per row', function () {
    // Three rows all missing company_name → one group, three rows.
    $csv = "company_name,email,phone_number\n,a@b.com,111\n,c@d.com,222\n,e@f.com,333\n";
    $file = UploadedFile::fake()->createWithContent('clients.csv', $csv);

    $importId = $this->postJson('/api/clients/import', ['file' => $file])->json('import_id');
    $status = $this->getJson("/api/imports/{$importId}/status")->json();

    expect($status['failed'])->toBe(3);
    expect($status['errors'])->toHaveCount(1); // a single grouped message
    expect($status['errors'][0]['message'])->toBe('The company name field is required.');
    expect($status['errors'][0]['count'])->toBe(3);
    expect($status['errors'][0]['rows'])->toBe([2, 3, 4]);
});

it('rejects non-csv files', function () {
    $file = UploadedFile::fake()->create('clients.pdf', 10);

    $this->postJson('/api/clients/import', ['file' => $file])
        ->assertStatus(422);
});

it('rejects requests with no file', function () {
    $this->postJson('/api/clients/import', [])
        ->assertStatus(422);
});

it('flags duplicates after import', function () {
    $csv = "company_name,email,phone_number\nAcme,a@b.com,111\nAcme,a@b.com,111\nUnique,u@u.com,222\n";
    $file = UploadedFile::fake()->createWithContent('clients.csv', $csv);

    $this->postJson('/api/clients/import', ['file' => $file]);

    expect(Client::where('is_duplicate', true)->count())->toBe(2);
    expect(Client::where('is_duplicate', false)->count())->toBe(1);
});

it('flags a record matching one from an earlier import as a duplicate', function () {
    $this->postJson('/api/clients/import', [
        'file' => UploadedFile::fake()->createWithContent(
            'first.csv',
            "company_name,email,phone_number\nAcme,a@b.com,111\nSolo,s@s.com,999\n",
        ),
    ]);

    expect(Client::where('is_duplicate', true)->count())->toBe(0);

    // Second import re-adds Acme: the previously-unique Acme must now be flagged
    // alongside the new row, while the untouched Solo record stays unique.
    $this->postJson('/api/clients/import', [
        'file' => UploadedFile::fake()->createWithContent(
            'second.csv',
            "company_name,email,phone_number\nAcme,a@b.com,111\n",
        ),
    ]);

    expect(Client::where('company_name', 'Acme')->where('is_duplicate', true)->count())->toBe(2);
    expect(Client::where('company_name', 'Solo')->first()->is_duplicate)->toBeFalse();
});

it('rejects a csv missing required headers', function () {
    $csv = "name,email_address\nAcme,a@b.com\n";
    $file = UploadedFile::fake()->createWithContent('clients.csv', $csv);

    $importId = $this->postJson('/api/clients/import', ['file' => $file])->json('import_id');

    $status = $this->getJson("/api/imports/{$importId}/status")->json();

    expect($status['status'])->toBe(Import::STATUS_FAILED);
    expect(Client::count())->toBe(0);
});

it('returns 404 for a non-existent import id', function () {
    $this->getJson('/api/imports/99999/status')->assertStatus(404);
});

it('handles an empty csv with only headers', function () {
    $csv = "company_name,email,phone_number\n";
    $file = UploadedFile::fake()->createWithContent('clients.csv', $csv);

    $importId = $this->postJson('/api/clients/import', ['file' => $file])->json('import_id');

    $status = $this->getJson("/api/imports/{$importId}/status")->json();

    expect($status['status'])->toBe(Import::STATUS_COMPLETED);
    expect($status['total_rows'])->toBe(0);
    expect($status['imported'])->toBe(0);
    expect($status['failed'])->toBe(0);
});
