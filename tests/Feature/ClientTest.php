<?php

use App\Models\Client;

it('generates a duplicate hash on save', function () {
    $client = Client::factory()->create([
        'company_name' => 'Acme Inc',
        'email' => 'Test@Example.com',
        'phone_number' => '1234567890',
    ]);

    $expected = hash('sha256', 'acme inc|test@example.com|1234567890');

    expect($client->duplicate_hash)->toBe($expected);
});

it('produces the same hash for case and whitespace variants', function () {
    $a = Client::factory()->create([
        'company_name' => ' Acme ',
        'email' => 'a@b.com',
        'phone_number' => '123',
    ]);

    $b = Client::factory()->create([
        'company_name' => 'acme',
        'email' => 'A@B.com',
        'phone_number' => '123',
    ]);

    expect($a->duplicate_hash)->toBe($b->duplicate_hash);
});

it('produces different hashes for different phone numbers', function () {
    $a = Client::factory()->create([
        'company_name' => 'Acme',
        'email' => 'a@b.com',
        'phone_number' => '111',
    ]);

    $b = Client::factory()->create([
        'company_name' => 'Acme',
        'email' => 'a@b.com',
        'phone_number' => '222',
    ]);

    expect($a->duplicate_hash)->not->toBe($b->duplicate_hash);
});

it('recomputes the hash when fields are updated', function () {
    $client = Client::factory()->create([
        'company_name' => 'Acme',
        'email' => 'a@b.com',
        'phone_number' => '111',
    ]);

    $original = $client->duplicate_hash;

    $client->update(['phone_number' => '999']);

    expect($client->duplicate_hash)->not->toBe($original);
    expect($client->duplicate_hash)->toBe(
        Client::computeHash('Acme', 'a@b.com', '999')
    );
});