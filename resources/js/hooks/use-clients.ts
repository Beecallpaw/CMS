import { useCallback, useEffect, useState } from 'react';
import ClientController from '@/actions/App/Http/Controllers/Api/ClientController';
import type {
    ClientFilter,
    Client,
    ClientFilters,
    ClientStats,
    Paginated,
    SortColumn,
} from '@/components/clients/types';
import { api } from '@/lib/api';

const FILTER_VALUES: ClientFilter[] = ['all', 'duplicates', 'unique'];
const SORT_VALUES: SortColumn[] = [
    'company_name',
    'email',
    'phone_number',
    'is_duplicate',
    'group',
    'id',
    'updated_at',
];

/**
 * Seed filters from the URL query string so deep links (e.g. the dashboard's
 * clickable stat cards: /clients?filter=duplicates&sort=group) apply.
 */
function initialFilters(): ClientFilters {
    const params =
        typeof window === 'undefined'
            ? new URLSearchParams()
            : new URLSearchParams(window.location.search);

    const filter = params.get('filter') as ClientFilter | null;
    const sort = params.get('sort') as SortColumn | null;

    return {
        filter: filter && FILTER_VALUES.includes(filter) ? filter : 'all',
        search: params.get('search') ?? '',
        sort: sort && SORT_VALUES.includes(sort) ? sort : 'id',
        direction: params.get('direction') === 'desc' ? 'desc' : 'asc',
    };
}

/**
 * Owns the clients listing state and loads data from the JSON API. Filters and
 * sorting reset pagination; every change refetches the list and stats together.
 */
export function useClients() {
    const [filters, setFilters] = useState<ClientFilters>(initialFilters);
    const [page, setPage] = useState(1);
    const [perPage, setPerPageState] = useState(10);
    const [list, setList] = useState<Paginated<Client> | null>(null);
    const [stats, setStats] = useState<ClientStats | null>(null);

    // Loading is derived from the absence of data rather than a separate flag,
    // which keeps the effect free of synchronous setState calls.
    const loading = list === null;

    const refetch = useCallback(async () => {
        const [listResult, statsResult] = await Promise.all([
            api.get<Paginated<Client>>(
                ClientController.index.url({
                    query: { ...filters, page, per_page: perPage },
                }),
            ),
            api.get<ClientStats>(ClientController.stats.url()),
        ]);
        setList(listResult);
        setStats(statsResult);
    }, [filters, page, perPage]);

    const setPerPage = (value: number) => {
        setPage(1);
        setPerPageState(value);
    };

    useEffect(() => {
        // Fetching data on mount / filter change: the setState calls inside
        // refetch run after the await, not synchronously within the effect.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void refetch();
    }, [refetch]);

    const updateFilters = (next: Partial<ClientFilters>) => {
        setPage(1);
        setFilters((prev) => ({ ...prev, ...next }));
    };

    const toggleSort = (column: ClientFilters['sort']) => {
        updateFilters({
            sort: column,
            direction:
                filters.sort === column && filters.direction === 'asc'
                    ? 'desc'
                    : 'asc',
        });
    };

    return {
        filters,
        updateFilters,
        toggleSort,
        page,
        setPage,
        perPage,
        setPerPage,
        list,
        stats,
        loading,
        refetch,
    };
}
