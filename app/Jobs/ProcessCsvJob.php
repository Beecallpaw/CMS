<?php

namespace App\Jobs;

use App\Models\Client;
use App\Models\Import;
use App\Services\ClientRowValidator;
use App\Services\DuplicateDetectionService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Storage;
use SplFileObject;
use Throwable;

class ProcessCsvJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    /**
     * Allow large imports (up to ~20 MB / hundreds of thousands of rows) to run
     * to completion without the worker killing the job.
     */
    public int $timeout = 600;

    /**
     * @var list<string>
     */
    private const REQUIRED_HEADERS = ['company_name', 'email', 'phone_number'];

    /**
     * Number of valid rows to insert per batch.
     */
    private const CHUNK_SIZE = 500;

    /**
     * Persist running tallies to the Import record every N rows so the detail
     * page can poll and show live progress while a large file is processing.
     */
    private const PROGRESS_INTERVAL = 500;

    /**
     * Cap on row numbers stored per distinct error message, to bound the size of
     * the errors JSON when a large file fails the same validation en masse.
     */
    private const MAX_ROWS_PER_ERROR = 1000;

    public function __construct(
        public Import $import,
        public string $disk,
        public string $path,
    ) {}

    public function handle(ClientRowValidator $validator, DuplicateDetectionService $duplicates): void
    {
        $this->import->update(['status' => Import::STATUS_PROCESSING]);

        try {
            $file = $this->openCsv();
            $headers = $this->readHeaders($file);

            $missing = array_diff(self::REQUIRED_HEADERS, $headers);

            if ($missing !== []) {
                $this->markFailed('CSV is missing required headers: '.implode(', ', $missing));

                return;
            }

            // Highest id before the import, so we can later find exactly the rows
            // this import inserted (id > $startId) and re-evaluate only their groups.
            $startId = Client::max('id') ?? 0;

            $summary = $this->importRows($file, $headers, $validator);

            if ($summary['imported'] > 0) {
                $duplicates->refreshForHashes($this->importedHashes($startId));
            }

            $this->import->update([
                'status' => Import::STATUS_COMPLETED,
                ...$summary,
            ]);
        } catch (Throwable $e) {
            $this->import->update([
                'status' => Import::STATUS_FAILED,
                'errors' => $this->generalError('Unexpected error: '.$e->getMessage()),
            ]);

            throw $e;
        } finally {
            Storage::disk($this->disk)->delete($this->path);
        }
    }

    private function openCsv(): SplFileObject
    {
        $file = new SplFileObject(Storage::disk($this->disk)->path($this->path), 'r');
        $file->setFlags(SplFileObject::READ_CSV | SplFileObject::READ_AHEAD | SplFileObject::SKIP_EMPTY | SplFileObject::DROP_NEW_LINE);

        return $file;
    }

    /**
     * Read and normalise the header row (the cursor starts on it).
     *
     * @return array<int, string>
     */
    private function readHeaders(SplFileObject $file): array
    {
        $headers = $file->current();

        return is_array($headers) ? array_map(static fn ($h) => trim((string) $h), $headers) : [];
    }

    /**
     * Stream the data rows: validate each, batch-insert the valid ones, collect
     * grouped errors for the invalid ones, and persist live progress.
     *
     * @param  array<int, string>  $headers
     * @return array{total_rows: int, imported: int, failed: int, errors: list<array{message: string, count: int, rows: list<int>}>}
     */
    private function importRows(SplFileObject $file, array $headers, ClientRowValidator $validator): array
    {
        $totalRows = 0;
        $imported = 0;
        $failed = 0;
        // Group validation failures by message so a repeated error stores its
        // text once alongside the affected row numbers, not once per row.
        $errorCounts = [];
        $errorRows = [];
        $batch = [];
        $now = now();

        $file->next(); // Skip the header row.

        while ($file->valid()) {
            $record = $file->current();
            $file->next();

            $row = $this->parseRow($record, $headers);

            if ($row === null) {
                continue;
            }

            $totalRows++;
            $rowNumber = $totalRows + 1; // +1 for the header row.

            $result = $validator->validate($row);

            if ($result->fails()) {
                $failed++;
                $this->recordErrors($errorCounts, $errorRows, $rowNumber, $result->errors()->all());
            } else {
                $batch[] = $this->insertRow($row, $now);
                $imported++;

                if (count($batch) >= self::CHUNK_SIZE) {
                    Client::insert($batch);
                    $batch = [];
                }
            }

            if ($totalRows % self::PROGRESS_INTERVAL === 0) {
                $this->import->update([
                    'total_rows' => $totalRows,
                    'imported' => $imported,
                    'failed' => $failed,
                ]);
            }
        }

        if ($batch !== []) {
            Client::insert($batch);
        }

        return [
            'total_rows' => $totalRows,
            'imported' => $imported,
            'failed' => $failed,
            'errors' => $this->buildErrors($errorCounts, $errorRows),
        ];
    }

    /**
     * Combine a raw CSV record with the headers and trim the fields we import.
     * Returns null for the blank/garbage lines SplFileObject can yield.
     *
     * @param  array<int, string>  $headers
     * @return array{company_name: string, email: string, phone_number: string}|null
     */
    private function parseRow(mixed $record, array $headers): ?array
    {
        if (! is_array($record) || $record === [null]) {
            return null;
        }

        $record = array_combine($headers, array_pad(array_slice($record, 0, count($headers)), count($headers), null));

        return [
            'company_name' => trim((string) ($record['company_name'] ?? '')),
            'email' => trim((string) ($record['email'] ?? '')),
            'phone_number' => trim((string) ($record['phone_number'] ?? '')),
        ];
    }

    /**
     * Build a Client insert payload (with its duplicate hash) for a valid row.
     *
     * @param  array{company_name: string, email: string, phone_number: string}  $row
     * @return array<string, mixed>
     */
    private function insertRow(array $row, mixed $now): array
    {
        return [
            ...$row,
            'duplicate_hash' => Client::computeHash($row['company_name'], $row['email'], $row['phone_number']),
            'is_duplicate' => false,
            'created_at' => $now,
            'updated_at' => $now,
        ];
    }

    /**
     * Tally a failed row's messages, capping the stored row numbers per message.
     *
     * @param  array<string, int>  $counts
     * @param  array<string, list<int>>  $rows
     * @param  array<int, string>  $messages
     */
    private function recordErrors(array &$counts, array &$rows, int $rowNumber, array $messages): void
    {
        foreach ($messages as $message) {
            $counts[$message] = ($counts[$message] ?? 0) + 1;

            if (count($rows[$message] ?? []) < self::MAX_ROWS_PER_ERROR) {
                $rows[$message][] = $rowNumber;
            }
        }
    }

    /**
     * Shape the grouped errors into the array stored on the Import record.
     *
     * @param  array<string, int>  $counts
     * @param  array<string, list<int>>  $rows
     * @return list<array{message: string, count: int, rows: list<int>}>
     */
    private function buildErrors(array $counts, array $rows): array
    {
        $errors = [];

        foreach ($counts as $message => $count) {
            $errors[] = [
                'message' => $message,
                'count' => $count,
                'rows' => $rows[$message] ?? [],
            ];
        }

        return $errors;
    }

    /**
     * Distinct hashes of the rows this import inserted (id greater than the
     * pre-import maximum), used to re-evaluate only the affected groups.
     *
     * @return Collection<int, string>
     */
    private function importedHashes(int $startId): Collection
    {
        return Client::query()
            ->where('id', '>', $startId)
            ->distinct()
            ->pluck('duplicate_hash');
    }

    /**
     * Mark the import as failed with a single, non-row-specific error.
     */
    private function markFailed(string $message): void
    {
        $this->import->update([
            'status' => Import::STATUS_FAILED,
            'errors' => $this->generalError($message),
        ]);
    }

    /**
     * Shape a non-row-specific error (missing headers, fatal failure) the same
     * way as grouped row errors so the consumer only handles one format.
     *
     * @return array<int, array{message: string, count: int, rows: list<int>}>
     */
    private function generalError(string $message): array
    {
        return [[
            'message' => $message,
            'count' => 0,
            'rows' => [],
        ]];
    }
}
