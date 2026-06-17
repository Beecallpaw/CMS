import { Link } from '@inertiajs/react';
import { ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import ImportController from '@/actions/App/Http/Controllers/Api/ImportController';
import { TablePagination } from '@/components/clients/table-pagination';
import type { Paginated } from '@/components/clients/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { api } from '@/lib/api';
import { show as importsShow } from '@/routes/imports';

type ImportStatusValue = 'pending' | 'processing' | 'completed' | 'failed';

type ImportRecord = {
    id: number;
    filename: string;
    status: ImportStatusValue;
    total_rows: number;
    imported: number;
    failed: number;
    created_at: string;
};

const STATUS_VARIANT: Record<
    ImportStatusValue,
    'default' | 'secondary' | 'destructive' | 'outline'
> = {
    completed: 'default',
    processing: 'secondary',
    pending: 'outline',
    failed: 'destructive',
};

export function ImportsPanel() {
    const [page, setPage] = useState(1);
    const [list, setList] = useState<Paginated<ImportRecord> | null>(null);
    const loading = list === null;

    const refetch = useCallback(async () => {
        const result = await api.get<Paginated<ImportRecord>>(
            ImportController.index.url({ query: { page } }),
        );
        setList(result);
    }, [page]);

    useEffect(() => {
        // setState runs after the await, not synchronously within the effect.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void refetch();
    }, [refetch]);

    const rows = list?.data ?? [];

    return (
        <div className="flex flex-col gap-4">
            <div className="rounded-lg border">
                <Table>
                    <TableHeader>
                        <TableRow className="hover:bg-transparent">
                            <TableHead>File</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Imported</TableHead>
                            <TableHead>Failed</TableHead>
                            <TableHead>When</TableHead>
                            <TableHead className="text-right"></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {loading &&
                            Array.from({ length: 5 }).map((_, i) => (
                                <TableRow key={`skeleton-${i}`}>
                                    {Array.from({ length: 6 }).map((__, j) => (
                                        <TableCell key={j}>
                                            <Skeleton className="h-4 w-full" />
                                        </TableCell>
                                    ))}
                                </TableRow>
                            ))}
                        {!loading && rows.length === 0 && (
                            <TableRow className="hover:bg-transparent">
                                <TableCell
                                    colSpan={6}
                                    className="py-12 text-center text-muted-foreground"
                                >
                                    No imports yet.
                                </TableCell>
                            </TableRow>
                        )}
                        {!loading &&
                            rows.map((item) => (
                                <TableRow key={item.id}>
                                    <TableCell className="font-medium">
                                        {item.filename}
                                    </TableCell>
                                    <TableCell>
                                        <Badge
                                            variant={STATUS_VARIANT[item.status]}
                                            className="capitalize"
                                        >
                                            {item.status}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="tabular-nums">
                                        {item.imported}/{item.total_rows}
                                    </TableCell>
                                    <TableCell className="tabular-nums">
                                        {item.failed}
                                    </TableCell>
                                    <TableCell className="text-muted-foreground">
                                        {new Date(
                                            item.created_at,
                                        ).toLocaleString()}
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <Button
                                            asChild
                                            variant="ghost"
                                            size="sm"
                                        >
                                            <Link
                                                href={importsShow.url(item.id)}
                                            >
                                                View
                                                <ChevronRight className="size-4" />
                                            </Link>
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))}
                    </TableBody>
                </Table>
            </div>

            {list && (
                <TablePagination
                    currentPage={list.current_page}
                    lastPage={list.last_page}
                    from={list.from}
                    to={list.to}
                    total={list.total}
                    onPageChange={setPage}
                />
            )}
        </div>
    );
}
