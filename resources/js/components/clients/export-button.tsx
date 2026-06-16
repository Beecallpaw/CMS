import { Download } from 'lucide-react';
import ClientController from '@/actions/App/Http/Controllers/Api/ClientController';
import type { ClientFilter } from '@/components/clients/types';
import { Button } from '@/components/ui/button';

/**
 * Downloads as CSV — a plain anchor so the browser handles the streamed file.
 * When rows are selected, exports exactly those; otherwise exports the current
 * view (active filter + search). The label reflects whichever applies.
 */
export function ExportButton({
    filter,
    search,
    selectedIds,
}: {
    filter: ClientFilter;
    search: string;
    selectedIds: number[];
}) {
    const hasSelection = selectedIds.length > 0;

    const label = hasSelection
        ? `Export selected (${selectedIds.length})`
        : filter === 'duplicates'
          ? 'Export duplicates'
          : filter === 'unique'
            ? 'Export unique'
            : 'Export all';

    const href = hasSelection
        ? ClientController.export.url({ query: { ids: selectedIds } })
        : ClientController.export.url({ query: { filter, search } });

    return (
        <Button asChild variant="outline">
            <a href={href}>
                <Download className="size-4" />
                {label}
            </a>
        </Button>
    );
}
