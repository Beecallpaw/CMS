<?php

namespace App\Services;

use App\Models\Client;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ClientExportService
{
    /**
     * The columns exported, matching the import format.
     *
     * @var list<string>
     */
    private const COLUMNS = ['company_name', 'email', 'phone_number'];

    /**
     * Stream a CSV download of clients. When $ids is given, exactly those records
     * are exported (a selection); otherwise the export matches the listing's
     * duplicate filter and search term, so it mirrors what's on screen.
     *
     * @param  array<int, int>|null  $ids
     */
    public function download(?string $filter = null, ?string $search = null, ?array $ids = null): StreamedResponse
    {
        $isSelection = ! empty($ids);
        $filename = 'clients-'.($isSelection ? 'selected' : ($filter ?: 'all')).'.csv';

        return response()->streamDownload(function () use ($filter, $search, $ids, $isSelection) {
            $handle = fopen('php://output', 'w');

            fputcsv($handle, self::COLUMNS);

            Client::query()
                ->when(
                    $isSelection,
                    fn ($query) => $query->whereIn('id', $ids),
                    fn ($query) => $query->filter($filter)->search($search),
                )
                ->orderBy('id')
                ->lazy()
                ->each(function (Client $client) use ($handle) {
                    fputcsv($handle, [
                        $client->company_name,
                        $client->email,
                        $client->phone_number,
                    ]);
                });

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv',
        ]);
    }
}
