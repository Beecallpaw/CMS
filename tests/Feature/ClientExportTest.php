<?php

use App\Models\Client;
use App\Models\User;

beforeEach(function () {
    $this->actingAs(User::factory()->create());

    Client::factory()->create(['company_name' => 'Acme', 'email' => 'a@b.com', 'phone_number' => '111', 'is_duplicate' => true]);
    Client::factory()->create(['company_name' => 'Acme', 'email' => 'a@b.com', 'phone_number' => '111', 'is_duplicate' => true]);
    Client::factory()->create(['company_name' => 'Unique', 'email' => 'u@u.com', 'phone_number' => '222', 'is_duplicate' => false]);
});

it('exports all clients as csv', function () {
    $response = $this->get('/api/clients/export');

    $response->assertOk();
    $response->assertHeader('content-type', 'text/csv; charset=UTF-8');

    $content = $response->streamedContent();

    expect($content)->toContain('company_name,email,phone_number');
    expect(substr_count($content, "\n"))->toBe(4); // header + 3 rows
    expect($content)->toContain('Unique');
});

it('exports only duplicates when filtered', function () {
    $content = $this->get('/api/clients/export?filter=duplicates')->streamedContent();

    expect($content)->toContain('Acme');
    expect($content)->not->toContain('Unique');
    expect(substr_count($content, "\n"))->toBe(3); // header + 2 duplicate rows
});

it('exports only unique records when filtered', function () {
    $content = $this->get('/api/clients/export?filter=unique')->streamedContent();

    expect($content)->toContain('Unique');
    expect($content)->not->toContain('Acme');
    expect(substr_count($content, "\n"))->toBe(2); // header + 1 unique row
});

it('exports the searched results', function () {
    $content = $this->get('/api/clients/export?search=Unique')->streamedContent();

    expect($content)->toContain('Unique');
    expect($content)->not->toContain('Acme');
    expect(substr_count($content, "\n"))->toBe(2); // header + 1 matching row
});

it('exports only the selected ids', function () {
    $unique = Client::where('company_name', 'Unique')->first();

    $content = $this->get('/api/clients/export?ids[]='.$unique->id)->streamedContent();

    expect($content)->toContain('Unique');
    expect($content)->not->toContain('Acme');
    expect(substr_count($content, "\n"))->toBe(2); // header + 1 selected row
});

it('selection takes precedence over the filter when exporting', function () {
    $unique = Client::where('company_name', 'Unique')->first();

    $content = $this->get('/api/clients/export?filter=duplicates&ids[]='.$unique->id)->streamedContent();

    expect($content)->toContain('Unique');
    expect($content)->not->toContain('Acme');
});

it('requires authentication to export', function () {
    auth()->logout();

    $this->get('/api/clients/export')->assertUnauthorized();
});
