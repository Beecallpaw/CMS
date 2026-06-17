import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Download } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import ImportController from '@/actions/App/Http/Controllers/Api/ImportController';
import type { ImportStatus } from '@/components/clients/types';
import Heading from '@/components/heading';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { api } from '@/lib/api';
import { dashboard } from '@/routes';

type StatusValue = ImportStatus['status'];

const STATUS_VARIANT: Record<
    StatusValue,
    'default' | 'secondary' | 'destructive' | 'outline'
> = {
    completed: 'default',
    processing: 'secondary',
    pending: 'outline',
    failed: 'destructive',
};

function formatDateTime(value: string | null): string {
    return value ? new Date(value).toLocaleString() : '—';
}

function Stat({ label, value }: { label: string; value: number }) {
    return (
        <Card>
            <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="text-2xl font-semibold tabular-nums">
                    {value.toLocaleString()}
                </p>
            </CardContent>
        </Card>
    );
}

export default function ImportShow({ importId }: { importId: number }) {
    const [status, setStatus] = useState<ImportStatus | null>(null);
    const pollRef = useRef<number | null>(null);

    const isRunning =
        status?.status === 'pending' || status?.status === 'processing';

    const load = useCallback(async () => {
        const data = await api.get<ImportStatus>(
            ImportController.status.url(importId),
        );
        setStatus(data);

        if (
            (data.status === 'completed' || data.status === 'failed') &&
            pollRef.current !== null
        ) {
            window.clearInterval(pollRef.current);
            pollRef.current = null;
        }
    }, [importId]);

    useEffect(() => {
        // setState happens after the await, not synchronously in the effect.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void load();
        pollRef.current = window.setInterval(() => {
            void load();
        }, 1500);

        return () => {
            if (pollRef.current !== null) {
                window.clearInterval(pollRef.current);
                pollRef.current = null;
            }
        };
    }, [load]);

    const downloadErrors = () => {
        if (!status?.errors.length) {
            return;
        }

        // Expand the grouped errors back to one row-per-line for fixing the source file.
        const lines: Array<[string, string]> = [];

        status.errors.forEach((group) => {
            if (group.rows.length === 0) {
                lines.push(['', group.message]);
            } else {
                group.rows.forEach((row) =>
                    lines.push([String(row), group.message]),
                );
            }
        });

        lines.sort((a, b) => Number(a[0]) - Number(b[0]));

        const rows = [['row', 'error'], ...lines];
        const csv = rows
            .map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(','))
            .join('\n');

        const url = URL.createObjectURL(
            new Blob([csv], { type: 'text/csv' }),
        );
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `import-${importId}-errors.csv`;
        anchor.click();
        URL.revokeObjectURL(url);
    };

    return (
        <>
            <Head title="Import detail" />

            <div className="flex flex-col gap-6 p-4">
                <div className="flex items-center justify-between gap-4">
                    <Heading
                        title={status?.filename ?? 'Import'}
                        description="Import results and validation errors."
                    />
                    <Button asChild variant="outline" size="sm">
                        <Link href={dashboard()}>
                            <ArrowLeft className="size-4" />
                            Back
                        </Link>
                    </Button>
                </div>

                {status === null ? (
                    <Skeleton className="h-40 w-full" />
                ) : (
                    <>
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between">
                                <CardTitle className="flex items-center gap-2">
                                    {isRunning && <Spinner className="size-4" />}
                                    Status
                                </CardTitle>
                                <Badge
                                    variant={STATUS_VARIANT[status.status]}
                                    className="capitalize"
                                >
                                    {status.status}
                                </Badge>
                            </CardHeader>
                            <CardContent className="grid gap-4 sm:grid-cols-2">
                                <div>
                                    <p className="text-sm text-muted-foreground">
                                        Started
                                    </p>
                                    <p className="font-medium">
                                        {formatDateTime(status.created_at)}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-sm text-muted-foreground">
                                        {isRunning ? 'Last updated' : 'Finished'}
                                    </p>
                                    <p className="font-medium">
                                        {formatDateTime(status.updated_at)}
                                    </p>
                                </div>
                            </CardContent>
                        </Card>

                        <div className="grid gap-4 sm:grid-cols-3">
                            <Stat label="Total rows" value={status.total_rows} />
                            <Stat label="Imported" value={status.imported} />
                            <Stat label="Failed" value={status.failed} />
                        </div>

                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between">
                                <CardTitle>
                                    Errors ({status.errors.length})
                                </CardTitle>
                                {status.errors.length > 0 && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={downloadErrors}
                                    >
                                        <Download className="size-4" />
                                        Download errors
                                    </Button>
                                )}
                            </CardHeader>
                            <CardContent>
                                {status.errors.length === 0 ? (
                                    <p className="py-6 text-center text-sm text-muted-foreground">
                                        {isRunning
                                            ? 'Processing…'
                                            : 'No errors — every row imported cleanly.'}
                                    </p>
                                ) : (
                                    <div className="rounded-lg border">
                                        <Table>
                                            <TableHeader>
                                                <TableRow className="hover:bg-transparent">
                                                    <TableHead>Error</TableHead>
                                                    <TableHead className="w-24">
                                                        Rows
                                                    </TableHead>
                                                    <TableHead>
                                                        Affected rows
                                                    </TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {status.errors.map(
                                                    (group, i) => (
                                                        <TableRow key={i}>
                                                            <TableCell className="font-medium text-destructive">
                                                                {group.message}
                                                            </TableCell>
                                                            <TableCell className="tabular-nums">
                                                                {group.count ||
                                                                    '—'}
                                                            </TableCell>
                                                            <TableCell className="max-w-md truncate font-mono text-xs text-muted-foreground">
                                                                {group.rows.join(
                                                                    ', ',
                                                                )}
                                                                {group.count >
                                                                    group.rows
                                                                        .length &&
                                                                    ` (+${group.count - group.rows.length} more)`}
                                                            </TableCell>
                                                        </TableRow>
                                                    ),
                                                )}
                                            </TableBody>
                                        </Table>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </>
                )}
            </div>
        </>
    );
}

ImportShow.layout = {
    breadcrumbs: [{ title: 'Clients', href: dashboard() }],
};
