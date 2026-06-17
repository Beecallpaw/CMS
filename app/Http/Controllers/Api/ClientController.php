<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Services\ClientExportService;
use App\Services\DuplicateDetectionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ClientController extends Controller
{
    /**
     * Columns the listing may be sorted by.
     *
     * @var list<string>
     */
    private const SORTABLE = ['company_name', 'email', 'phone_number', 'is_duplicate', 'group', 'id', 'updated_at'];

    /**
     * Paginated, filterable, sortable listing of clients.
     */
    public function index(Request $request): LengthAwarePaginator
    {
        $sort = $request->string('sort')->toString();
        $sort = in_array($sort, self::SORTABLE, true) ? $sort : 'id';
        $direction = $request->string('direction')->toString() === 'desc' ? 'desc' : 'asc';

        // "group" is the public name for ordering by the (hidden) hash column.
        $sortColumn = $sort === 'group' ? 'duplicate_hash' : $sort;

        $perPage = max(1, min($request->integer('per_page', 10), 100));

        return Client::query()
            ->filter($request->string('filter')->toString())
            ->search($request->string('search')->toString())
            ->orderBy($sortColumn, $direction)
            ->paginate($perPage)
            ->withQueryString();
    }

    /**
     * Aggregate client counts for the dashboard / listing header.
     */
    public function stats(): JsonResponse
    {
        return response()->json(Client::stats());
    }

    /**
     * Return every client in the same duplicate group as the given client. The
     * hash is resolved server-side from the client, so it never appears in URLs.
     */
    public function group(Client $client): JsonResponse
    {
        $members = Client::query()
            ->where('duplicate_hash', $client->duplicate_hash)
            ->orderBy('id')
            ->get();

        return response()->json(['data' => $members]);
    }

    /**
     * Stream a filtered CSV export of clients.
     */
    public function export(Request $request, ClientExportService $exporter): StreamedResponse
    {
        $validated = $request->validate([
            'ids' => ['sometimes', 'array'],
            'ids.*' => ['integer'],
        ]);

        return $exporter->download(
            $request->string('filter')->toString(),
            $request->string('search')->toString(),
            $validated['ids'] ?? null,
        );
    }

    /**
     * Create a single client and flag duplicates if it matches existing records.
     */
    public function store(Request $request, DuplicateDetectionService $duplicates): JsonResponse
    {
        $client = Client::create($request->validate($this->clientRules()));

        // The new record may collide with existing ones, so re-evaluate its group.
        $duplicates->refreshForHashes([$client->duplicate_hash]);

        return response()->json($client->fresh(), 201);
    }

    /**
     * Update a client's details and re-evaluate duplicate flags (the hash changes).
     */
    public function update(Request $request, Client $client, DuplicateDetectionService $duplicates): JsonResponse
    {
        $validated = $request->validate($this->clientRules());

        // Editing changes the hash, so both the old and new groups may change.
        $oldHash = $client->duplicate_hash;
        $client->update($validated);

        $duplicates->refreshForHashes([$oldHash, $client->refresh()->duplicate_hash]);

        return response()->json($client->fresh());
    }

    /**
     * Validation rules shared by creating and updating a client.
     *
     * @return array<string, list<string>>
     */
    private function clientRules(): array
    {
        return [
            'company_name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'phone_number' => ['required', 'string', 'max:20', 'regex:/^[0-9+\-\s()]+$/'],
        ];
    }

    /**
     * Delete a single client (used to resolve duplicates).
     */
    public function destroy(Client $client, DuplicateDetectionService $duplicates): JsonResponse
    {
        $hash = $client->duplicate_hash;
        $client->delete();

        $duplicates->refreshForHashes([$hash]);

        return response()->json(status: 204);
    }

    /**
     * Resolve every duplicate group by keeping the earliest record in each and
     * deleting the rest. Leaves the dataset with zero duplicates.
     */
    public function dedupe(DuplicateDetectionService $duplicates): JsonResponse
    {
        $deleted = Client::query()
            ->where('is_duplicate', true)
            ->whereNotIn('id', function ($query): void {
                $query->select('id')->fromSub(function ($sub): void {
                    $sub->from('clients')
                        ->where('is_duplicate', true)
                        ->groupBy('duplicate_hash')
                        ->selectRaw('MIN(id) as id');
                }, 'keep');
            })
            ->delete();

        $duplicates->markDuplicates();

        return response()->json(['deleted' => $deleted]);
    }

    /**
     * Delete multiple clients at once and re-evaluate duplicate flags.
     */
    public function bulkDestroy(Request $request, DuplicateDetectionService $duplicates): JsonResponse
    {
        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer'],
        ]);

        $hashes = Client::whereIn('id', $validated['ids'])->pluck('duplicate_hash');

        $deleted = Client::whereIn('id', $validated['ids'])->delete();

        $duplicates->refreshForHashes($hashes);

        return response()->json(['deleted' => $deleted]);
    }
}
