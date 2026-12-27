import { Link, router, usePage } from '@inertiajs/react';
import type { SharedProps } from '@/types';

const linkClass =
    'block py-2 text-sm text-muted transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 sm:py-1.5';

export function Footer() {
    const { appName, auth, supportEmail } = usePage<SharedProps>().props;
    const user = auth.user;

    return (
        <footer className="border-t border-border/60 bg-card/40">
            <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1.2fr]">
                    <div className="min-w-0 text-center sm:text-left">
                        <p className="break-words text-base font-semibold">{appName}</p>
                        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted sm:mx-0">
                            Independent election intelligence for Nigeria. Source-linked reporting, open
                            methodology.
                        </p>
                        <a
                            href={`mailto:${supportEmail}`}
                            className="mt-4 inline-block max-w-full break-all text-sm text-muted transition hover:text-foreground"
                        >
                            {supportEmail}
                        </a>
                    </div>

                    <nav aria-label="Platform">
                        <h3 className="text-sm font-semibold uppercase tracking-wider">Platform</h3>
                        <ul className="mt-3">
                            <li>
                                <Link href="/" className={linkClass}>
                                    Home
                                </Link>
                            </li>
                            <li>
                                <Link href="/elections" className={linkClass}>
                                    Elections
                                </Link>
                            </li>
                            <li>
                                <Link href="/map" className={linkClass}>
                                    Map
                                </Link>
                            </li>
                            <li>
                                <Link href="/analytics" className={linkClass}>
                                    Analytics
                                </Link>
                            </li>
                            <li>
                                <Link href="/discrepancies" className={linkClass}>
                                    Discrepancies
                                </Link>
                            </li>
                            <li>
                                <Link href="/coverage" className={linkClass}>
                                    Coverage
                                </Link>
                            </li>
                        </ul>
                    </nav>

                    <nav aria-label="Support">
                        <h3 className="text-sm font-semibold uppercase tracking-wider">Support</h3>
                        <ul className="mt-3">
                            <li>
                                <Link href="/faq" className={linkClass}>
                                    FAQ
                                </Link>
                            </li>
                            <li>
                                <Link href="/contact" className={linkClass}>
                                    Contact
                                </Link>
                            </li>
                            <li>
                                <Link href="/volunteer" className={linkClass}>
                                    Volunteer
                                </Link>
                            </li>
                            <li>
                                <Link href="/agents" className={linkClass}>
                                    Agents
                                </Link>
                            </li>
                            <li>
                                <a href={`mailto:${supportEmail}`} className={linkClass}>
                                    Email support
                                </a>
                            </li>
                        </ul>
                    </nav>

                    <nav aria-label="Access">
                        <h3 className="text-sm font-semibold uppercase tracking-wider">Access</h3>
                        <ul className="mt-3">
                            {user ? (
                                user.can_access_situation_room ? (
                                    <li>
                                        <Link href="/situation-room" className={linkClass}>
                                            Situation room
                                        </Link>
                                    </li>
                                ) : (
                                    <>
                                        <li>
                                            <Link href="/submission/create" className={linkClass}>
                                                Submit result
                                            </Link>
                                        </li>
                                        <li>
                                            <button
                                                type="button"
                                                onClick={() => router.post('/logout')}
                                                className={linkClass}
                                            >
                                                Sign out
                                            </button>
                                        </li>
                                    </>
                                )
                            ) : (
                                <li>
                                    <Link href="/login" className={linkClass}>
                                        Sign in
                                    </Link>
                                </li>
                            )}
                        </ul>
                    </nav>
                </div>

                <div className="flex flex-col items-center gap-3 border-t border-border/60 py-5 text-center text-xs text-muted sm:flex-row sm:justify-between sm:text-left">
                    <p className="min-w-0">
                        © {new Date().getFullYear()} {appName}. Official results remain the sole
                        responsibility of INEC.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
                        <Link href="/privacy" className="py-1 transition hover:text-foreground">
                            Privacy
                        </Link>
                        <Link href="/terms" className="py-1 transition hover:text-foreground">
                            Terms
                        </Link>
                    </div>
                </div>
            </div>
        </footer>
    );
}
