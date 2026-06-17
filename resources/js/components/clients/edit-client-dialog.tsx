import { Pencil } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import ClientController from '@/actions/App/Http/Controllers/Api/ClientController';
import type { Client } from '@/components/clients/types';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, ApiError } from '@/lib/api';

type Errors = Partial<Record<'company_name' | 'email' | 'phone_number', string>>;

/**
 * Edit a client's details. Saving recomputes the duplicate hash server-side, so
 * the caller refetches via onSaved.
 */
export function EditClientDialog({
    client,
    onSaved,
}: {
    client: Client;
    onSaved: () => void;
}) {
    const [open, setOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState<Errors>({});

    const submit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(event.currentTarget));

        setSaving(true);
        setErrors({});

        try {
            await api.put(ClientController.update.url(client.id), data);
            toast.success('Client updated');
            setOpen(false);
            onSaved();
        } catch (err) {
            if (err instanceof ApiError && err.status === 422) {
                setErrors({
                    company_name: err.error('company_name'),
                    email: err.error('email'),
                    phone_number: err.error('phone_number'),
                });
            } else {
                toast.error('Could not update client.');
            }
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Edit client">
                    <Pencil className="size-4" />
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogTitle>Edit client</DialogTitle>
                <DialogDescription>
                    Update the record. Duplicate flags are recalculated on save.
                </DialogDescription>

                <form onSubmit={submit} className="flex flex-col gap-4">
                    <div className="grid gap-2">
                        <Label htmlFor="company_name">Company</Label>
                        <Input
                            id="company_name"
                            name="company_name"
                            defaultValue={client.company_name}
                            required
                        />
                        <InputError message={errors.company_name} />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="email">Email</Label>
                        <Input
                            id="email"
                            name="email"
                            type="email"
                            defaultValue={client.email}
                            required
                        />
                        <InputError message={errors.email} />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="phone_number">Phone</Label>
                        <Input
                            id="phone_number"
                            name="phone_number"
                            defaultValue={client.phone_number}
                            required
                        />
                        <InputError message={errors.phone_number} />
                    </div>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setOpen(false)}
                            disabled={saving}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" disabled={saving}>
                            {saving ? 'Saving…' : 'Save changes'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
