import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import AppLogoMark from '@keyringjs/ui-react/components/app-logo-mark';
import { useShared } from '@/lib/shared';

/**
 * The Inertia app's auth-simple-layout: a soft blue backdrop, the logo and
 * name above a raised card. Pages that draw their own heading (the
 * challenge) leave the title out.
 */
export default function AuthLayout({
    children,
    title,
    description,
}: {
    children?: ReactNode;
    title?: string;
    description?: string;
}) {
    const { name } = useShared();

    return (
        <div className="flex min-h-svh flex-col items-center justify-center bg-auth-backdrop px-4 py-10 sm:px-6">
            <div className="flex w-full max-w-[400px] flex-col gap-6">
                <Link
                    to="/"
                    className="flex items-center gap-2.5 self-center rounded-lg text-[15px] font-medium outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                >
                    <AppLogoMark />
                    {name}
                </Link>

                <main className="rounded-2xl bg-card p-6 text-card-foreground shadow-dialog sm:p-8">
                    {title && (
                        <div className="mb-6 space-y-1.5 text-center">
                            <h1 className="text-xl font-medium tracking-tight">
                                {title}
                            </h1>
                            {description && (
                                <p className="text-sm text-balance text-muted-foreground">
                                    {description}
                                </p>
                            )}
                        </div>
                    )}
                    {children}
                </main>
            </div>
        </div>
    );
}
