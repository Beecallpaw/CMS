<?php

use App\Models\Client;
use App\Services\DuplicateDetectionService;

it('marks records sharing a hash as duplicates', function () {
    Client::factory()->create(['company_name' => 'Acme', 'email' => 'a@b.com', 'phone_number' => '111']);
    Client::factory()->create(['company_name' => 'Acme', 'email' => 'a@b.com', 'phone_number' => '111']);
    $unique = Client::factory()->create(['company_name' => 'Other', 'email' => 'x@y.com', 'phone_number' => '222']);

    app(DuplicateDetectionService::class)->markDuplicates();

    expect(Client::where('is_duplicate', true)->count())->toBe(2);
    expect($unique->refresh()->is_duplicate)->toBeFalse();
});

it('marks a group of three or more matching records', function () {
    Client::factory()->count(3)->create(['company_name' => 'Acme', 'email' => 'a@b.com', 'phone_number' => '111']);

    app(DuplicateDetectionService::class)->markDuplicates();

    expect(Client::where('is_duplicate', true)->count())->toBe(3);
});

it('is idempotent and unflags records that no longer have a duplicate', function () {
    $a = Client::factory()->create(['company_name' => 'Acme', 'email' => 'a@b.com', 'phone_number' => '111']);
    $b = Client::factory()->create(['company_name' => 'Acme', 'email' => 'a@b.com', 'phone_number' => '111']);

    $service = app(DuplicateDetectionService::class);
    $service->markDuplicates();

    expect($a->refresh()->is_duplicate)->toBeTrue();
    expect($b->refresh()->is_duplicate)->toBeTrue();

    $b->update(['phone_number' => '999']);
    $service->markDuplicates();

    expect($a->refresh()->is_duplicate)->toBeFalse();
    expect($b->refresh()->is_duplicate)->toBeFalse();
});

it('does nothing when there are no records', function () {
    app(DuplicateDetectionService::class)->markDuplicates();

    expect(Client::count())->toBe(0);
});

it('flags duplicates across more hashes than fit in a single bound query', function () {
    $distinctHashes = 1500;
    $now = now();
    $rows = [];

    for ($i = 0; $i < $distinctHashes; $i++) {
        foreach ([0, 1] as $copy) {
            $rows[] = [
                'company_name' => "Company {$i}",
                'email' => "c{$i}@example.com",
                'phone_number' => "555{$i}",
                'duplicate_hash' => "hash-{$i}",
                'is_duplicate' => false,
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }
    }

    Client::insert($rows);

    app(DuplicateDetectionService::class)->markDuplicates();

    expect(Client::where('is_duplicate', true)->count())->toBe($distinctHashes * 2);
});
