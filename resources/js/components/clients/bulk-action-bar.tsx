import { Trash2, X } from 'lucide-react';
import { DeleteClientDialog } from '@/components/clients/delete-client-dialog';
import { Button } from '@/components/ui/button';

export function BulkActionBar({
    count,
    onClear,
    onDelete,
}: {
    count: number;
    onClear: () => void;
    onDelete: (done: () => void) => void;
}) {
    if (count === 0) {
        return null;
    }

    return (
        <div className="flex items-center justify-between rounded-lg border bg-muted/50 px-4 py-2">
            <div className="flex items-center gap-2 text-sm">
                <Button
                    variant="ghost"
                    size="icon"
                    className="size-7"
                    onClick={onClear}
                    aria-label="Clear selection"
                >
                    <X className="size-4" />
                </Button>
                <span className="font-medium">{count} selected</span>
            </div>
            <DeleteClientDialog
                title={`Delete ${count} client${count > 1 ? 's' : ''}?`}
                description="This permanently removes the selected clients. Duplicate flags will be recalculated."
                onConfirm={onDelete}
                trigger={
                    <Button variant="destructive" size="sm">
                        <Trash2 className="size-4" />
                        Delete selected
                    </Button>
                }
            />
        </div>
    );
}
