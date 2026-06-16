import { Head } from '@inertiajs/react';
import { useState } from 'react';
import ClientController from '@/actions/App/Http/Controllers/Api/ClientController';
import { BulkActionBar } from '@/components/clients/bulk-action-bar';
import { ClientStatsCards } from '@/components/clients/client-stats';
import { ClientToolbar } from '@/components/clients/client-toolbar';
import { ClientsTable } from '@/components/clients/clients-table';
import { TablePagination } from '@/components/clients/table-pagination';
import type { ClientFilter, SortColumn } from '@/components/clients/types';
import Heading from '@/components/heading';
import { ImportsPanel } from '@/components/imports/imports-panel';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useClients } from '@/hooks/use-clients';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';

type Tab = 'clients' | 'imports';

export default function Dashboard() {
    const {
        filters,
        updateFilters,
        toggleSort,
        setPage,
        perPage,
        setPerPage,
        list,
        stats,
        loading,
        refetch,
    } = useClients();

    const [tab, setTab] = useState<Tab>('clients');
    const [selected, setSelected] = useState<Set<number>>(new Set());
    const clearSelection = () => setSelected(new Set());

    const rows = list?.data ?? [];

    const toggleRow = (id: number, checked: boolean) => {
        setSelected((prev) => {
            const next = new Set(prev);

            if (checked) {
                next.add(id);
            } else {
                next.delete(id);
            }

            return next;
        });
    };

    const toggleAll = (checked: boolean) => {
        setSelected(
            checked ? new Set(rows.map((client) => client.id)) : new Set(),
        );
    };

    const afterMutation = () => {
        clearSelection();
        void refetch();
    };

    const deleteOne = async (id: number, done: () => void) => {
        try {
            await api.delete(ClientController.destroy.url(id));
            afterMutation();
        } finally {
            done();
        }
    };

    const deleteSelected = async (done: () => void) => {
        try {
            await api.delete(ClientController.bulkDestroy.url(), {
                ids: Array.from(selected),
            });
            afterMutation();
        } finally {
            done();
        }
    };

    const removeDuplicates = async (done: () => void) => {
        try {
            await api.delete(ClientController.dedupe.url());
            afterMutation();
        } finally {
            done();
        }
    };

    const selectFilter = (filter: ClientFilter, sort?: SortColumn) => {
        setTab('clients');
        updateFilters(sort ? { filter, sort } : { filter });
    };

    return (
        <>
            <Head title="Clients" />

            <div className="flex flex-col gap-6 p-4">
                <Heading
                    title="Manage Clients"
                    description="Import, review, and export client records with duplicate detection."
                />

                {/* Stat cards double as the filter control. */}
                <ClientStatsCards
                    stats={stats}
                    activeFilter={tab === 'clients' ? filters.filter : undefined}
                    onSelect={selectFilter}
                />

                <div className="flex gap-1 border-b">
                    <TabButton
                        active={tab === 'clients'}
                        onClick={() => setTab('clients')}
                    >
                        Clients
                    </TabButton>
                    <TabButton
                        active={tab === 'imports'}
                        onClick={() => setTab('imports')}
                    >
                        Imports
                    </TabButton>
                </div>

                <Card>
                    <CardContent className="flex flex-col gap-4">
                        {tab === 'clients' ? (
                            <>
                                <ClientToolbar
                                    filter={filters.filter}
                                    search={filters.search}
                                    duplicateCount={stats?.duplicates ?? 0}
                                    selectedIds={Array.from(selected)}
                                    onSearch={(search) =>
                                        updateFilters({ search })
                                    }
                                    onCreated={refetch}
                                    onImported={refetch}
                                    onDedupe={removeDuplicates}
                                />

                                <BulkActionBar
                                    count={selected.size}
                                    onClear={clearSelection}
                                    onDelete={deleteSelected}
                                />

                                <ClientsTable
                                    data={rows}
                                    loading={loading && !list}
                                    sort={filters.sort}
                                    direction={filters.direction}
                                    onSort={toggleSort}
                                    selected={selected}
                                    onToggleRow={toggleRow}
                                    onToggleAll={toggleAll}
                                    onDelete={deleteOne}
                                    onGroupChanged={afterMutation}
                                    onSaved={afterMutation}
                                />

                                {list && (
                                    <TablePagination
                                        currentPage={list.current_page}
                                        lastPage={list.last_page}
                                        from={list.from}
                                        to={list.to}
                                        total={list.total}
                                        perPage={perPage}
                                        onPageChange={setPage}
                                        onPerPageChange={setPerPage}
                                    />
                                )}
                            </>
                        ) : (
                            <ImportsPanel />
                        )}
                    </CardContent>
                </Card>
            </div>
        </>
    );
}

function TabButton({
    active,
    onClick,
    children,
}: {
    active: boolean;
    onClick: () => void;
    children: React.ReactNode;
}) {
    return (
        <Button
            variant="ghost"
            onClick={onClick}
            className={cn(
                '-mb-px rounded-none border-b-2 border-transparent',
                active && 'border-primary text-primary',
            )}
        >
            {children}
        </Button>
    );
}

Dashboard.layout = {
    breadcrumbs: [
        {
            title: 'Clients',
            href: dashboard(),
        },
    ],
};
