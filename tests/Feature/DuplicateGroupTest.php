<?php

use App\Models\Client;
use App\Models\User;
use App\Services\DuplicateDetectionService;

beforeEach(function () {
    $this->actingAs(User::factory()->create());
});

it('returns every member of a duplicate group by client id', function () {
    $a = Client::factory()->create(['company_name' => 'Acme', 'email' => 'a@b.com', 'phone_number' => '111']);
    $b = Client::factory()->create(['company_name' => 'Acme', 'email' => 'a@b.com', 'phone_number' => '111']);
    Client::factory()->create(['company_name' => 'Other', 'email' => 'o@o.com', 'phone_number' => '222']);
    app(DuplicateDetectionService::class)->markDuplicates();

    $this->getJson("/api/clients/{$a->id}/group")
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.id', $a->id)
        ->assertJsonPath('data.1.id', $b->id);
});

it('never exposes the raw duplicate hash, only an opaque group token', function () {
    $a = Client::factory()->create(['company_name' => 'Acme', 'email' => 'a@b.com', 'phone_number' => '111']);
    Client::factory()->create(['company_name' => 'Acme', 'email' => 'a@b.com', 'phone_number' => '111']);
    app(DuplicateDetectionService::class)->markDuplicates();

    $row = $this->getJson('/api/clients')->json('data.0');

    expect($row)->not->toHaveKey('duplicate_hash');
    expect($row['group'])->toBeString();
    expect($row['group'])->not->toBe($a->refresh()->duplicate_hash);
});

it('clusters duplicate groups together when sorting by group', function () {
    Client::factory()->create(['company_name' => 'Acme', 'email' => 'a@b.com', 'phone_number' => '111']);
    Client::factory()->create(['company_name' => 'Zeta', 'email' => 'z@z.com', 'phone_number' => '999']);
    Client::factory()->create(['company_name' => 'Acme', 'email' => 'a@b.com', 'phone_number' => '111']);
    app(DuplicateDetectionService::class)->markDuplicates();

    $groups = collect(
        $this->getJson('/api/clients?sort=group&direction=asc')->json('data'),
    )->pluck('group');

    $adjacent = $groups[0] === $groups[1] || $groups[1] === $groups[2];
    expect($adjacent)->toBeTrue();
});
