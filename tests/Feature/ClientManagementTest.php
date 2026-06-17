<?php

use App\Models\Client;
use App\Models\User;
use App\Services\DuplicateDetectionService;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->actingAs(User::factory()->create());
});

it('renders the workspace shell', function () {
    $this->get('/dashboard')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('dashboard'));
});

it('lists clients via the api', function () {
    Client::factory()->count(3)->create(['is_duplicate' => false]);
    Client::factory()->create(['is_duplicate' => true]);

    $this->getJson('/api/clients')
        ->assertOk()
        ->assertJsonCount(4, 'data');
});

it('returns client stats with duplicate group count via the api', function () {
    // Two distinct duplicate groups (2 + 2 members) plus one unique record.
    Client::factory()->count(2)->create(['company_name' => 'Acme', 'email' => 'a@b.com', 'phone_number' => '111']);
    Client::factory()->count(2)->create(['company_name' => 'Globex', 'email' => 'g@b.com', 'phone_number' => '222']);
    Client::factory()->create(['company_name' => 'Unique', 'email' => 'u@u.com', 'phone_number' => '999']);

    app(DuplicateDetectionService::class)->markDuplicates();

    $this->getJson('/api/clients/stats')
        ->assertOk()
        ->assertExactJson([
            'total' => 5,
            'duplicates' => 4,
            'unique' => 1,
            'groups' => 2,
        ]);
});

it('updates a client and recalculates duplicates', function () {
    // Two identical records form a duplicate group.
    $a = Client::factory()->create(['company_name' => 'Acme', 'email' => 'a@b.com', 'phone_number' => '111']);
    $b = Client::factory()->create(['company_name' => 'Acme', 'email' => 'a@b.com', 'phone_number' => '111']);
    app(DuplicateDetectionService::class)->markDuplicates();

    expect($a->refresh()->is_duplicate)->toBeTrue();

    // Editing one record out of the group resolves the duplicate.
    $this->putJson("/api/clients/{$a->id}", [
        'company_name' => 'Acme Renamed',
        'email' => 'a@b.com',
        'phone_number' => '111',
    ])->assertOk()->assertJsonPath('company_name', 'Acme Renamed');

    expect($a->refresh()->is_duplicate)->toBeFalse();
    expect($b->refresh()->is_duplicate)->toBeFalse();
});

it('validates client updates', function () {
    $client = Client::factory()->create();

    $this->putJson("/api/clients/{$client->id}", [
        'company_name' => '',
        'email' => 'not-an-email',
        'phone_number' => 'abc',
    ])->assertStatus(422)
        ->assertJsonValidationErrors(['company_name', 'email', 'phone_number']);
});

it('filters the listing to duplicates only', function () {
    Client::factory()->count(2)->create(['is_duplicate' => true]);
    Client::factory()->count(3)->create(['is_duplicate' => false]);

    $this->getJson('/api/clients?filter=duplicates')
        ->assertOk()
        ->assertJsonCount(2, 'data');
});

it('creates a client', function () {
    $this->postJson('/api/clients', [
        'company_name' => 'New Co',
        'email' => 'new@co.com',
        'phone_number' => '5551234',
    ])
        ->assertCreated()
        ->assertJsonPath('company_name', 'New Co');

    expect(Client::where('email', 'new@co.com')->exists())->toBeTrue();
});

it('validates required fields when creating a client', function () {
    $this->postJson('/api/clients', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['company_name', 'email', 'phone_number']);
});

it('flags a created client that matches an existing record as a duplicate', function () {
    $existing = Client::factory()->create([
        'company_name' => 'Acme',
        'email' => 'a@b.com',
        'phone_number' => '111',
    ]);

    $this->postJson('/api/clients', [
        'company_name' => 'Acme',
        'email' => 'a@b.com',
        'phone_number' => '111',
    ])->assertCreated();

    expect($existing->refresh()->is_duplicate)->toBeTrue();
    expect(Client::where('is_duplicate', true)->count())->toBe(2);
});

it('searches the listing by company name', function () {
    Client::factory()->create(['company_name' => 'Findable Inc']);
    Client::factory()->create(['company_name' => 'Other Co']);

    $this->getJson('/api/clients?search=Findable')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.company_name', 'Findable Inc');
});

it('sorts the listing by company name descending', function () {
    Client::factory()->create(['company_name' => 'Alpha']);
    Client::factory()->create(['company_name' => 'Zeta']);

    $this->getJson('/api/clients?sort=company_name&direction=desc')
        ->assertOk()
        ->assertJsonPath('data.0.company_name', 'Zeta');
});

it('sorts the listing by last updated date', function () {
    $older = Client::factory()->create(['company_name' => 'Older', 'updated_at' => now()->subDay()]);
    $newer = Client::factory()->create(['company_name' => 'Newer', 'updated_at' => now()]);

    $this->getJson('/api/clients?sort=updated_at&direction=desc')
        ->assertOk()
        ->assertJsonPath('data.0.company_name', 'Newer');

    $this->getJson('/api/clients?sort=updated_at&direction=asc')
        ->assertOk()
        ->assertJsonPath('data.0.company_name', 'Older');
});

it('ignores an invalid sort column and falls back to id order', function () {
    $first = Client::factory()->create(['company_name' => 'Bravo']);
    $second = Client::factory()->create(['company_name' => 'Alpha']);

    $this->getJson('/api/clients?sort=secret_column&direction=sideways')
        ->assertOk()
        ->assertJsonPath('data.0.id', $first->id)
        ->assertJsonPath('data.1.id', $second->id);
});

it('paginates the api listing', function () {
    Client::factory()->count(30)->create();

    $this->getJson('/api/clients?per_page=10')
        ->assertOk()
        ->assertJsonCount(10, 'data')
        ->assertJsonPath('total', 30);
});

it('defaults to 10 per page and caps at 100', function () {
    Client::factory()->count(12)->create();

    $this->getJson('/api/clients')
        ->assertOk()
        ->assertJsonPath('per_page', 10);

    $this->getJson('/api/clients?per_page=500')
        ->assertOk()
        ->assertJsonPath('per_page', 100);
});

it('removes all duplicates keeping one per group', function () {
    // Group A: 3 copies. Group B: 2 copies. Plus one unique record.
    Client::factory()->count(3)->create(['company_name' => 'Acme', 'email' => 'a@b.com', 'phone_number' => '111']);
    Client::factory()->count(2)->create(['company_name' => 'Globex', 'email' => 'g@b.com', 'phone_number' => '222']);
    Client::factory()->create(['company_name' => 'Unique', 'email' => 'u@u.com', 'phone_number' => '999']);
    app(DuplicateDetectionService::class)->markDuplicates();

    $this->deleteJson('/api/clients/duplicates')
        ->assertOk()
        ->assertJsonPath('deleted', 3); // removed 2 from A + 1 from B

    // One survivor per group + the unique record; no duplicates remain.
    expect(Client::count())->toBe(3);
    expect(Client::where('is_duplicate', true)->count())->toBe(0);
    expect(Client::where('company_name', 'Acme')->count())->toBe(1);
    expect(Client::where('company_name', 'Globex')->count())->toBe(1);
});

it('deletes a client and recalculates duplicate flags', function () {
    $a = Client::factory()->create(['company_name' => 'Acme', 'email' => 'a@b.com', 'phone_number' => '111', 'is_duplicate' => true]);
    $b = Client::factory()->create(['company_name' => 'Acme', 'email' => 'a@b.com', 'phone_number' => '111', 'is_duplicate' => true]);

    $this->deleteJson("/api/clients/{$a->id}")->assertNoContent();

    expect(Client::find($a->id))->toBeNull();
    // The remaining partner is no longer a duplicate.
    expect($b->refresh()->is_duplicate)->toBeFalse();
});

it('bulk deletes clients and recalculates duplicates', function () {
    $a = Client::factory()->create(['company_name' => 'Acme', 'email' => 'a@b.com', 'phone_number' => '111', 'is_duplicate' => true]);
    $b = Client::factory()->create(['company_name' => 'Acme', 'email' => 'a@b.com', 'phone_number' => '111', 'is_duplicate' => true]);
    $c = Client::factory()->create(['company_name' => 'Keep', 'email' => 'k@k.com', 'phone_number' => '999']);

    $this->deleteJson('/api/clients/bulk', ['ids' => [$a->id, $b->id]])
        ->assertOk()
        ->assertJsonPath('deleted', 2);

    expect(Client::whereIn('id', [$a->id, $b->id])->count())->toBe(0);
    expect(Client::find($c->id))->not->toBeNull();
});

it('validates that bulk delete requires ids', function () {
    $this->deleteJson('/api/clients/bulk', ['ids' => []])
        ->assertStatus(422)
        ->assertJsonValidationErrors('ids');
});

it('requires authentication for the workspace', function () {
    auth()->logout();

    $this->get('/dashboard')->assertRedirect('/login');
});

it('requires authentication for the api', function () {
    auth()->logout();

    $this->getJson('/api/clients')->assertUnauthorized();
});
