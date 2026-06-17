import { router } from '@inertiajs/react';
import { ArrowRight, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import ImportController from '@/actions/App/Http/Controllers/Api/ImportController';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { api, ApiError } from '@/lib/api';
import { show as importsShow } from '@/routes/imports';

const REDIRECT_SECONDS = 5;

export function ImportDialog({ onImported }: { onImported: () => void }) {
    const [open, setOpen] = useState(false);
    const [file, setFile] = useState<File | null>(null);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState<string>();
    const [startedId, setStartedId] = useState<number | null>(null);
    const [seconds, setSeconds] = useState(REDIRECT_SECONDS);
    const redirectRef = useRef<number | null>(null);
    const tickRef = useRef<number | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const clearTimers = () => {
        if (redirectRef.current !== null) {
            window.clearTimeout(redirectRef.current);
            redirectRef.current = null;
        }

        if (tickRef.current !== null) {
            window.clearInterval(tickRef.current);
            tickRef.current = null;
        }
    };

    useEffect(() => clearTimers, []);

    const goToDetails = (id: number) => {
        clearTimers();
        router.visit(importsShow.url(id));
    };

    const reset = () => {
        clearTimers();
        setFile(null);
        setError(undefined);
        setStartedId(null);
        setSeconds(REDIRECT_SECONDS);

        if (inputRef.current) {
            inputRef.current.value = '';
        }
    };

    const submit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!file) {
            return;
        }

        setUploading(true);
        setError(undefined);

        try {
            const form = new FormData();
            form.append('file', file);

            const { import_id } = await api.post<{ import_id: number }>(
                ImportController.store.url(),
                form,
            );

            setStartedId(import_id);
            setSeconds(REDIRECT_SECONDS);
            redirectRef.current = window.setTimeout(
                () => goToDetails(import_id),
                REDIRECT_SECONDS * 1000,
            );
            tickRef.current = window.setInterval(
                () => setSeconds((s) => Math.max(0, s - 1)),
                1000,
            );
        } catch (err) {
            setError(
                err instanceof ApiError
                    ? (err.error('file') ?? err.message)
                    : 'Upload failed. Please try again.',
            );
        } finally {
            setUploading(false);
        }
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);

                if (!next) {
                    // Closing the dialog to stay on the table (rather than
                    // following the redirect) refreshes the list once so a
                    // finished import shows up.
                    if (startedId !== null) {
                        onImported();
                    }

                    reset();
                }
            }}
        >
            <DialogTrigger asChild>
                <Button>
                    <Upload className="size-4" />
                    Import CSV
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogTitle>Import CSV</DialogTitle>
                <DialogDescription>
                    Upload a CSV with columns <code>company_name</code>,{' '}
                    <code>email</code>, <code>phone_number</code>. Rows are
                    validated and duplicates flagged automatically.
                </DialogDescription>

                {startedId === null ? (
                    <form onSubmit={submit} className="flex flex-col gap-3">
                        <Input
                            ref={inputRef}
                            type="file"
                            accept=".csv,text/csv"
                            required
                            className="cursor-pointer"
                            onChange={(e) =>
                                setFile(e.target.files?.[0] ?? null)
                            }
                        />
                        <InputError message={error} />
                        <Button
                            type="submit"
                            disabled={!file || uploading}
                            className="self-start"
                        >
                            <Upload className="size-4" />
                            {uploading ? 'Uploading…' : 'Import'}
                        </Button>
                    </form>
                ) : (
                    <div className="flex flex-col gap-3 rounded-lg border p-4">
                        <div>
                            <p className="font-medium">Import started</p>
                            <p className="text-sm text-muted-foreground">
                                It's processing in the background. Opening the
                                details page in {seconds}s, where you can watch
                                progress and review any errors.
                            </p>
                        </div>
                        <Button
                            onClick={() => goToDetails(startedId)}
                            className="self-start"
                        >
                            View import details
                            <ArrowRight className="size-4" />
                        </Button>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
