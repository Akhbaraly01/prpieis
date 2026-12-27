import { Head, Link } from '@inertiajs/react';
import { PublicLayout } from '@/layouts/PublicLayout';

type Props = {
    status: number;
};

const messages: Record<number, string> = {
    403: 'You do not have access to this page. It may be outside your assigned area.',
    404: 'This page could not be found. It may have been moved or never existed.',
    419: 'Your session has expired. Please reload and try again.',
    429: 'Too many requests. Please wait a moment and try again.',
    500: 'Something went wrong on our side. Please try again shortly.',
};

export default function Error({ status }: Props) {
    const message = messages[status] ?? 'This page could not be displayed.';

    return (
        <PublicLayout>
            <Head title={`${status} — Error`} />
            <div className="container-page flex flex-col items-center py-16 text-center sm:py-24">
                <p className="text-6xl font-bold tracking-tight text-primary sm:text-7xl">{status}</p>
                <p className="mt-4 max-w-md text-sm leading-relaxed text-muted sm:text-base">{message}</p>
                <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                    <Link
                        href="/"
                        className="inline-flex h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-90"
                    >
                        Back to home
                    </Link>
                    <Link
                        href="/elections"
                        className="inline-flex h-11 items-center rounded-full border border-border bg-card px-5 text-sm font-semibold text-foreground transition hover:bg-muted"
                    >
                        Browse elections
                    </Link>
                </div>
            </div>
        </PublicLayout>
    );
}
