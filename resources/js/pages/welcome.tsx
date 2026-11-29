import { Head, Link, usePage } from '@inertiajs/react';
import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import AppLogoMark from '@keyringjs/ui-react/components/app-logo-mark';
import { Button } from '@keyringjs/ui-react/button';
import { dashboard, login, register } from '@/routes';

type Props = {
    /** What goes under the header, in place of the welcome. */
    children?: ReactNode;
};

export default function Welcome({ children }: Props) {
    const { auth, name } = usePage().props;

    return (
        <>
            <Head title="Welcome" />

            <div className="min-h-svh bg-ground text-foreground">
                <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
                    <Link
                        href="/"
                        className="flex items-center gap-2.5 rounded-lg text-[15px] font-medium outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                    >
                        <AppLogoMark />
                        {name}
                    </Link>

                    <nav className="flex items-center gap-2">
                        {auth.user ? (
                            <Button asChild variant="outline" size="sm">
                                <Link href={dashboard()}>Dashboard</Link>
                            </Button>
                        ) : (
                            <>
                                <Button asChild variant="ghost" size="sm">
                                    <Link href={login()}>Log in</Link>
                                </Button>
                                <Button asChild variant="outline" size="sm">
                                    <Link href={register()}>Register</Link>
                                </Button>
                            </>
                        )}
                    </nav>
                </header>

                <main className="mx-auto w-full max-w-5xl space-y-12 px-4 pt-4 pb-16 sm:px-6 lg:pt-8">
                    {children ?? (
                        <section className="overflow-hidden rounded-2xl bg-card bg-wash shadow-card">
                            <div className="max-w-2xl space-y-5 px-6 py-10 sm:px-10 sm:py-14">
                                <h1 className="text-3xl font-medium tracking-[-0.02em] sm:text-[2.75rem] sm:leading-[1.1]">
                                    Let’s get started
                                </h1>
                                <p className="text-base text-muted-foreground sm:text-lg">
                                    Sign in with a password or a passkey, add a
                                    second factor, and see where you’re signed
                                    in from Settings{' '}
                                    <ChevronRight
                                        role="img"
                                        aria-label="then"
                                        className="inline size-[1em] align-[-0.125em]"
                                    />{' '}
                                    Security.
                                </p>
                                <div className="flex flex-wrap gap-3 pt-1">
                                    {auth.user ? (
                                        <Button asChild>
                                            <Link href={dashboard()}>
                                                Go to the dashboard
                                            </Link>
                                        </Button>
                                    ) : (
                                        <>
                                            <Button asChild>
                                                <Link href={login()}>
                                                    Log in
                                                </Link>
                                            </Button>
                                            <Button asChild variant="outline">
                                                <Link href={register()}>
                                                    Register
                                                </Link>
                                            </Button>
                                        </>
                                    )}
                                </div>
                            </div>
                        </section>
                    )}
                </main>
            </div>
        </>
    );
}
