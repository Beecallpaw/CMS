import { UserPlus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import ClientController from '@/actions/App/Http/Controllers/Api/ClientController';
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
 * Create a single client. Saving recomputes duplicate flags server-side, so the
 * caller refetches via onCreated.
 */
export function CreateClientDialog({ onCreated }: { onCreated: () => void }) {
    const [open, setOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState<Errors>({});

    const submit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(event.currentTarget));

        setSaving(true);
        setErrors({});

        try {
            await api.post(ClientController.store.url(), data);
            toast.success('Client created');
            setOpen(false);
            onCreated();
        } catch (err) {
            if (err instanceof ApiError && err.status === 422) {
                setErrors({
                    company_name: err.error('company_name'),
                    email: err.error('email'),
                    phone_number: err.error('phone_number'),
                });
            } else {
                toast.error('Could not create client.');
            }
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);

                if (!next) {
                    setErrors({});
                }
            }}
        >
            <DialogTrigger asChild>
                <Button className="bg-green-200 text-green-900 hover:bg-green-300 dark:bg-green-900 dark:text-green-100 dark:hover:bg-green-800">
                    <UserPlus className="size-4" />
                    Add client
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogTitle>Add client</DialogTitle>
                <DialogDescription>
                    Create a single client. Duplicate flags are recalculated on
                    save.
                </DialogDescription>

                <form onSubmit={submit} className="flex flex-col gap-4">
                    <div className="grid gap-2">
                        <Label htmlFor="create_company_name">Company</Label>
                        <Input
                            id="create_company_name"
                            name="company_name"
                            required
                        />
                        <InputError message={errors.company_name} />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="create_email">Email</Label>
                        <Input
                            id="create_email"
                            name="email"
                            type="email"
                            required
                        />
                        <InputError message={errors.email} />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="create_phone_number">Phone</Label>
                        <Input
                            id="create_phone_number"
                            name="phone_number"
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
                            {saving ? 'Saving…' : 'Create client'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
