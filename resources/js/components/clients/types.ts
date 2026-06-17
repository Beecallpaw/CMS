export type Client = {
    id: number;
    company_name: string;
    email: string;
    phone_number: string;
    is_duplicate: boolean;
    /** Opaque, stable duplicate-group token (null when not a duplicate). */
    group: string | null;
    updated_at: string;
};

export type PaginationLink = {
    url: string | null;
    label: string;
    active: boolean;
};

export type Paginated<T> = {
    data: T[];
    links: PaginationLink[];
    current_page: number;
    last_page: number;
    from: number | null;
    to: number | null;
    total: number;
};

export type ClientFilter = 'all' | 'duplicates' | 'unique';

export type SortColumn =
    | 'company_name'
    | 'email'
    | 'phone_number'
    | 'is_duplicate'
    | 'group'
    | 'id'
    | 'updated_at';

export type SortDirection = 'asc' | 'desc';

export type ClientFilters = {
    filter: ClientFilter;
    search: string;
    sort: SortColumn;
    direction: SortDirection;
};

export type ClientStats = {
    total: number;
    duplicates: number;
    unique: number;
    groups: number;
};

export type ImportStatus = {
    import_id: number;
    filename: string;
    status: 'pending' | 'processing' | 'completed' | 'failed';
    total_rows: number;
    imported: number;
    failed: number;
    /** Validation failures grouped by message; `rows` is capped, `count` is the true total. */
    errors: Array<{ message: string; count: number; rows: number[] }>;
    created_at: string | null;
    updated_at: string | null;
};
