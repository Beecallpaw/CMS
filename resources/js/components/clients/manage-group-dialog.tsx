import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import ClientController from '@/actions/App/Http/Controllers/Api/ClientController';
import { groupColor } from '@/components/clients/group-color';
import type { Client } from '@/components/clients/types';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

/**
 * Shows every record in a client's duplicate group and lets the user delete
 * individual members to resolve it. Members are fetched by the client's id, so
 * the underlying hash never leaves the server.
 */
export function ManageGroupDialog({
    client,
    onChanged,
}: {
    client: Client;
    onChanged: () => void;
}) {
    const [open, setOpen] = useState(false);
    const [members, setMembers] = useState<Client[] | null>(null);
    const [deletingId, setDeletingId] = useState<number | null>(null);
    const color = groupColor(client.group ?? String(client.id));

    const load = async () => {
        const result = await api.get<{ data: Client[] }>(
            ClientController.group.url(client.id),
        );
        setMembers(result.data);
    };

    const openDialog = () => {
        setOpen(true);
        setMembers(null);
        void load();
    };

    const removeMember = async (id: number) => {
        setDeletingId(id);

        try {
            await api.delete(ClientController.destroy.url(id));
            await load();
            onChanged();
        } finally {
            setDeletingId(null);
        }
    };

    return (
        <>
            <button
                type="button"
                onClick={openDialog}
                className="inline-flex items-center gap-2 rounded-md px-1.5 py-0.5 hover:bg-muted/60"
                title="View duplicate group"
            >
                <span className={cn('size-2.5 rounded-full', color)} />
                <span className="font-mono text-xs text-muted-foreground">
                    {client.group?.slice(0, 6)}
                </span>
            </button>

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent>
                    <DialogTitle className="flex items-center gap-2">
                        <span className={cn('size-3 rounded-full', color)} />
                        Duplicate group
                    </DialogTitle>
                    <DialogDescription>
                        Records sharing the same company, email, and phone.
                        Delete extras to resolve the duplicate.
                    </DialogDescription>

                    {members === null ? (
                        <div className="space-y-2">
                            <Skeleton className="h-12 w-full" />
                            <Skeleton className="h-12 w-full" />
                        </div>
                    ) : members.length <= 1 ? (
                        <p className="py-4 text-sm text-muted-foreground">
                            This is no longer a duplicate group.
                        </p>
                    ) : (
                        <ul className="divide-y rounded-lg border">
                            {members.map((member) => (
                                <li
                                    key={member.id}
                                    className="flex items-center justify-between gap-3 p-3"
                                >
                                    <div className="min-w-0">
                                        <p className="truncate font-medium">
                                            {member.company_name}
                                        </p>
                                        <p className="truncate text-sm text-muted-foreground">
                                            {member.email} ·{' '}
                                            {member.phone_number}
                                        </p>
                                    </div>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        disabled={deletingId === member.id}
                                        onClick={() => removeMember(member.id)}
                                        aria-label={`Delete ${member.company_name}`}
                                    >
                                        <Trash2 className="size-4 text-destructive" />
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}
