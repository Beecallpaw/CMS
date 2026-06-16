import { ChevronDown, ChevronsUpDown, ChevronUp, Trash2 } from 'lucide-react';
import { DeleteClientDialog } from '@/components/clients/delete-client-dialog';
import { EditClientDialog } from '@/components/clients/edit-client-dialog';
import { ManageGroupDialog } from '@/components/clients/manage-group-dialog';
import type {
    Client,
    SortColumn,
    SortDirection,
} from '@/components/clients/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';

type CheckedState = boolean | 'indeterminate';

function formatUpdatedAt(value: string): string {
    return new Date(value).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });
}

const COLUMNS: { key: SortColumn; label: string }[] = [
    { key: 'company_name', label: 'Company' },
    { key: 'email', label: 'Email' },
    { key: 'phone_number', label: 'Phone' },
    { key: 'is_duplicate', label: 'Status' },
];

function SortHeader({
    column,
    label,
    sort,
    direction,
    onSort,
}: {
    column: SortColumn;
    label: string;
    sort: SortColumn;
    direction: SortDirection;
    onSort: (column: SortColumn) => void;
}) {
    const active = sort === column;

    return (
        <TableHead>
            <button
                type="button"
                onClick={() => onSort(column)}
                className="-ml-2 inline-flex h-8 items-center gap-1 rounded-md px-2 font-medium hover:bg-muted/60"
            >
                {label}
                {active ? (
                    direction === 'asc' ? (
                        <ChevronUp className="size-3.5" />
                    ) : (
                        <ChevronDown className="size-3.5" />
                    )
                ) : (
                    <ChevronsUpDown className="size-3.5 text-muted-foreground/60" />
                )}
            </button>
        </TableHead>
    );
}

export function ClientsTable({
    data,
    loading,
    sort,
    direction,
    onSort,
    selected,
    onToggleRow,
    onToggleAll,
    onDelete,
    onGroupChanged,
    onSaved,
}: {
    data: Client[];
    loading: boolean;
    sort: SortColumn;
    direction: SortDirection;
    onSort: (column: SortColumn) => void;
    selected: Set<number>;
    onToggleRow: (id: number, checked: boolean) => void;
    onToggleAll: (checked: boolean) => void;
    onDelete: (id: number, done: () => void) => void;
    onGroupChanged: () => void;
    onSaved: () => void;
}) {
    const allChecked: CheckedState =
        data.length > 0 && data.every((client) => selected.has(client.id))
            ? true
            : data.some((client) => selected.has(client.id))
              ? 'indeterminate'
              : false;

    return (
        <div className="rounded-lg border">
            <Table>
                <TableHeader>
                    <TableRow className="hover:bg-transparent">
                        <TableHead className="w-10">
                            <Checkbox
                                checked={allChecked}
                                onCheckedChange={(checked) =>
                                    onToggleAll(checked === true)
                                }
                                aria-label="Select all rows"
                            />
                        </TableHead>
                        {COLUMNS.map((column) => (
                            <SortHeader
                                key={column.key}
                                column={column.key}
                                label={column.label}
                                sort={sort}
                                direction={direction}
                                onSort={onSort}
                            />
                        ))}
                        <SortHeader
                            column="group"
                            label="Group"
                            sort={sort}
                            direction={direction}
                            onSort={onSort}
                        />
                        <SortHeader
                            column="updated_at"
                            label="Updated"
                            sort={sort}
                            direction={direction}
                            onSort={onSort}
                        />
                        <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {loading &&
                        Array.from({ length: 5 }).map((_, i) => (
                            <TableRow key={`skeleton-${i}`}>
                                {Array.from({ length: 8 }).map((__, j) => (
                                    <TableCell key={j}>
                                        <Skeleton className="h-4 w-full" />
                                    </TableCell>
                                ))}
                            </TableRow>
                        ))}
                    {!loading && data.length === 0 && (
                        <TableRow className="hover:bg-transparent">
                            <TableCell
                                colSpan={8}
                                className="py-12 text-center text-muted-foreground"
                            >
                                No clients found. Import a CSV to get started.
                            </TableCell>
                        </TableRow>
                    )}
                    {!loading &&
                        data.map((client) => {
                            const isSelected = selected.has(client.id);

                            return (
                                <TableRow
                                    key={client.id}
                                    data-state={
                                        isSelected ? 'selected' : undefined
                                    }
                                >
                                    <TableCell>
                                        <Checkbox
                                            checked={isSelected}
                                            onCheckedChange={(checked) =>
                                                onToggleRow(
                                                    client.id,
                                                    checked === true,
                                                )
                                            }
                                            aria-label={`Select ${client.company_name}`}
                                        />
                                    </TableCell>
                                    <TableCell className="font-medium">
                                        {client.company_name}
                                    </TableCell>
                                    <TableCell>{client.email}</TableCell>
                                    <TableCell>{client.phone_number}</TableCell>
                                    <TableCell>
                                        {client.is_duplicate ? (
                                            <Badge variant="destructive">
                                                Duplicate
                                            </Badge>
                                        ) : (
                                            <Badge variant="secondary">
                                                Unique
                                            </Badge>
                                        )}
                                    </TableCell>
                                    <TableCell>
                                        {client.is_duplicate ? (
                                            <ManageGroupDialog
                                                client={client}
                                                onChanged={onGroupChanged}
                                            />
                                        ) : (
                                            <span className="text-muted-foreground">
                                                —
                                            </span>
                                        )}
                                    </TableCell>
                                    <TableCell className="whitespace-nowrap text-muted-foreground">
                                        {formatUpdatedAt(client.updated_at)}
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <div className="flex items-center justify-end">
                                            <EditClientDialog
                                                client={client}
                                                onSaved={onSaved}
                                            />
                                            <DeleteClientDialog
                                                title="Delete client?"
                                                description={`This permanently removes ${client.company_name} (${client.email}). Duplicate flags will be recalculated.`}
                                                onConfirm={(done) =>
                                                    onDelete(client.id, done)
                                                }
                                                trigger={
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        aria-label="Delete client"
                                                    >
                                                        <Trash2 className="size-4 text-destructive" />
                                                    </Button>
                                                }
                                            />
                                        </div>
                                    </TableCell>
                                </TableRow>
                            );
                        })}
                </TableBody>
            </Table>
        </div>
    );
}
