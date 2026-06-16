import { Head, Link, usePage } from '@inertiajs/react';
import { CopyCheck, Download, Layers, Upload } from 'lucide-react';
import AppLogoIcon from '@/components/app-logo-icon';
import { Button } from '@/components/ui/button';
import { dashboard, login, register } from '@/routes';

const features = [
    {
        icon: Upload,
        title: 'CSV import',
        description:
            'Upload company name, email and phone number. Rows are validated, bad rows are reported, and valid rows import in batches on a background queue.',
    },
    {
        icon: CopyCheck,
        title: 'Duplicate detection',
        description:
            'Records sharing the same name, email and phone are matched by a normalized hash and flagged automatically after every import.',
    },
    {
        icon: Layers,
        title: 'Duplicate groups',
        description:
            'See exactly which records are linked. Review each group, keep the right record, and clean up the rest in a couple of clicks.',
    },
    {
        icon: Download,
        title: 'Export to CSV',
        description:
            'Send your cleaned client data back out to CSV whenever you need it — filtered, deduplicated, ready to use.',
    },
];

export default function Welcome() {
    const { auth } = usePage().props;

    return (
        <>
            <Head title="Client Manager" />

            <div className="flex min-h-screen flex-col bg-background text-foreground">
                <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-5">
                    <div className="flex items-center gap-2.5">
                        <div className="flex aspect-square size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
                            <AppLogoIcon className="size-5 fill-current" />
                        </div>
                        <span className="font-semibold">Client Manager</span>
                    </div>

                    <nav className="flex items-center gap-2">
                        {auth.user ? (
                            <Button asChild size="sm">
                                <Link href={dashboard()}>Dashboard</Link>
                            </Button>
                        ) : (
                            <>
                                <Button asChild variant="ghost" size="sm">
                                    <Link href={login()}>Log in</Link>
                                </Button>
                                <Button asChild size="sm">
                                    <Link href={register()}>Register</Link>
                                </Button>
                            </>
                        )}
                    </nav>
                </header>

                <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-6">
                    <section className="flex flex-col items-start gap-6 py-16 sm:py-24">
                        <span className="rounded-full border px-3 py-1 text-xs font-medium text-muted-foreground">
                            Import · Deduplicate · Export
                        </span>
                        <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
                            Clean client data, without the spreadsheet mess.
                        </h1>
                        <p className="max-w-xl text-lg text-muted-foreground">
                            Import client lists from CSV, automatically catch
                            duplicates, review them in clear groups, and export
                            a tidy result — all in one place.
                        </p>
                        <div className="flex flex-wrap gap-3">
                            <Button asChild size="lg">
                                <Link
                                    href={auth.user ? dashboard() : register()}
                                >
                                    {auth.user
                                        ? 'Go to dashboard'
                                        : 'Get started'}
                                </Link>
                            </Button>
                            {!auth.user && (
                                <Button asChild variant="outline" size="lg">
                                    <Link href={login()}>Log in</Link>
                                </Button>
                            )}
                        </div>
                    </section>

                    <section className="grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2">
                        {features.map((feature) => (
                            <div
                                key={feature.title}
                                className="flex flex-col gap-3 bg-background p-6"
                            >
                                <feature.icon className="size-5 text-foreground" />
                                <h2 className="font-medium">{feature.title}</h2>
                                <p className="text-sm text-muted-foreground">
                                    {feature.description}
                                </p>
                            </div>
                        ))}
                    </section>
                </main>

                <footer className="mx-auto w-full max-w-5xl px-6 py-8 text-sm text-muted-foreground">
                    Client Management System
                </footer>
            </div>
        </>
    );
}
