import { Head } from '@inertiajs/react';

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

// Standalone by design: exception rendering bypasses the shared-props
// middleware, so this page must not depend on layout/shared data.
export default function Error({ status }: Props) {
    const message = messages[status] ?? 'This page could not be displayed.';

    return (
        <>
            <Head title={`${status} — Error`} />
            <div className="flex min-h-screen items-center justify-center bg-background px-4 py-16">
                <div className="w-full max-w-md text-center">
                    <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">REITS</p>
                    <p className="mt-6 text-6xl font-bold tracking-tight text-primary sm:text-7xl">{status}</p>
                    <p className="mt-4 text-sm leading-relaxed text-muted sm:text-base">{message}</p>
                    <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                        <a
                            href="/"
                            className="inline-flex h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-90"
                        >
                            Back to home
                        </a>
                        <a
                            href="/elections"
                            className="inline-flex h-11 items-center rounded-full border border-border bg-card px-5 text-sm font-semibold text-foreground transition hover:bg-muted"
                        >
                            Browse elections
                        </a>
                    </div>
                </div>
            </div>
        </>
    );
}
