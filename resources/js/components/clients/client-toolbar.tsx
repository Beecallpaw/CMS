import { Search, Sparkles } from 'lucide-react';
import { CreateClientDialog } from '@/components/clients/create-client-dialog';
import { DeleteClientDialog } from '@/components/clients/delete-client-dialog';
import { ExportButton } from '@/components/clients/export-button';
import { ImportDialog } from '@/components/clients/import-dialog';
import type { ClientFilter } from '@/components/clients/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

/**
 * Action row for the clients table: search + grouped import / export, plus a
 * one-click "remove duplicates" when any exist. Filtering is driven by the
 * clickable stat cards above the table.
 */
export function ClientToolbar({
    filter,
    search,
    duplicateCount,
    selectedIds,
    onSearch,
    onCreated,
    onImported,
    onDedupe,
}: {
    filter: ClientFilter;
    search: string;
    duplicateCount: number;
    selectedIds: number[];
    onSearch: (search: string) => void;
    onCreated: () => void;
    onImported: () => void;
    onDedupe: (done: () => void) => void;
}) {
    return (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <form
                className="relative w-full sm:max-w-xs"
                onSubmit={(e) => {
                    e.preventDefault();
                    const value = new FormData(e.currentTarget).get('search');
                    onSearch(typeof value === 'string' ? value : '');
                }}
            >
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                {/* key resets the uncontrolled input when the server-side search changes */}
                <Input
                    key={search}
                    type="search"
                    name="search"
                    placeholder="Search clients…"
                    defaultValue={search}
                    className="w-full pl-8"
                />
            </form>

            <div className="flex w-full flex-nowrap items-center gap-2 overflow-x-auto sm:w-auto [&>*]:shrink-0">
                {duplicateCount > 0 && (
                    <DeleteClientDialog
                        title="Remove all duplicates?"
                        description="Keeps the earliest record in each duplicate group and deletes the rest. This cannot be undone."
                        onConfirm={onDedupe}
                        trigger={
                            <Button variant="outline">
                                <Sparkles className="size-4" />
                                Remove duplicates
                            </Button>
                        }
                    />
                )}
                <CreateClientDialog onCreated={onCreated} />
                <ImportDialog onImported={onImported} />
                <ExportButton
                    filter={filter}
                    search={search}
                    selectedIds={selectedIds}
                />
            </div>
        </div>
    );
}
