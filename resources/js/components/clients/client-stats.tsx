import { CopyCheck, Layers, UserCheck, Users2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type {
    ClientFilter,
    ClientStats,
    SortColumn,
} from '@/components/clients/types';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

type CardDef = {
    key: string;
    label: string;
    value: number | null;
    icon: LucideIcon;
    accent: string;
    filter: ClientFilter;
    sort?: SortColumn;
};

function buildCards(stats: ClientStats | null): CardDef[] {
    return [
        {
            key: 'total',
            label: 'Total clients',
            value: stats?.total ?? null,
            icon: Users2,
            accent: 'bg-primary/10 text-primary',
            filter: 'all',
        },
        {
            key: 'duplicates',
            label: 'Duplicates',
            value: stats?.duplicates ?? null,
            icon: CopyCheck,
            accent: 'bg-destructive/10 text-destructive',
            filter: 'duplicates',
        },
        {
            key: 'unique',
            label: 'Unique',
            value: stats?.unique ?? null,
            icon: UserCheck,
            accent: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
            filter: 'unique',
        }
    ];
}

/**
 * Stat cards that double as the listing's filter control. Clicking a card
 * applies its filter (and, for groups, clusters by duplicate hash).
 */
export function ClientStatsCards({
    stats,
    activeFilter,
    onSelect,
}: {
    stats: ClientStats | null;
    activeFilter?: ClientFilter;
    onSelect: (filter: ClientFilter, sort?: SortColumn) => void;
}) {
    return (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {buildCards(stats).map((card) => {
                const Icon = card.icon;
                const active =
                    card.key !== 'groups' && activeFilter === card.filter;

                return (
                    <Card
                        key={card.key}
                        role="button"
                        tabIndex={0}
                        onClick={() => onSelect(card.filter, card.sort)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                onSelect(card.filter, card.sort);
                            }
                        }}
                        className={cn(
                            'cursor-pointer transition-colors hover:border-primary/40 hover:bg-muted/40',
                            active && 'border-primary ring-1 ring-primary',
                        )}
                    >
                        <CardContent className="flex items-center gap-4 pt-6">
                            <div className={cn('rounded-lg p-2.5', card.accent)}>
                                <Icon className="size-5" />
                            </div>
                            <div>
                                <p className="text-sm text-muted-foreground">
                                    {card.label}
                                </p>
                                {card.value === null ? (
                                    <Skeleton className="mt-1 h-7 w-12" />
                                ) : (
                                    <p
                                        className={cn(
                                            'text-2xl font-semibold tabular-nums',
                                            active && 'text-primary',
                                        )}
                                    >
                                        {card.value.toLocaleString()}
                                    </p>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                );
            })}
        </div>
    );
}
