<?php

namespace App\Services;

use App\Models\Client;
use Illuminate\Support\Collection;

class DuplicateDetectionService
{
    /**
     * Number of hashes bound per UPDATE so a large re-import never overflows a single statement.
     */
    private const HASH_CHUNK = 1000;

    /**
     * Re-evaluate duplicate flags across the entire table.
     */
    public function markDuplicates(): void
    {
        Client::query()->update(['is_duplicate' => false]);

        $this->flagDuplicates($this->duplicatedHashes());
    }

    /**
     * Re-evaluate duplicate flags for only the given hash groups
     *
     * @param  iterable<int, string|null>  $hashes
     */
    public function refreshForHashes(iterable $hashes): void
    {
        collect($hashes)
            ->filter()
            ->unique()
            ->values()
            ->chunk(self::HASH_CHUNK)
            ->each(function (Collection $chunk): void {
                $within = $chunk->all();

                Client::query()
                    ->whereIn('duplicate_hash', $within)
                    ->update(['is_duplicate' => false]);

                $this->flagDuplicates($this->duplicatedHashes($within));
            });
    }

    /**
     * Hashes shared by more than one record.
     *
     * @param  array<int, string>|null  $within
     * @return Collection<int, string>
     */
    private function duplicatedHashes(?array $within = null): Collection
    {
        return Client::query()
            ->when($within !== null, fn ($query) => $query->whereIn('duplicate_hash', $within))
            ->groupBy('duplicate_hash')
            ->havingRaw('COUNT(*) > 1')
            ->pluck('duplicate_hash');
    }

    /**
     * Flag every record in the given (already-confirmed duplicate) hash groups.
     *
     * @param  Collection<int, string>  $hashes
     */
    private function flagDuplicates(Collection $hashes): void
    {
        $hashes->chunk(self::HASH_CHUNK)->each(function (Collection $chunk): void {
            Client::query()
                ->whereIn('duplicate_hash', $chunk->all())
                ->update(['is_duplicate' => true]);
        });
    }
}
