import { createFileRoute, Link } from '@tanstack/react-router';
import { TriangleAlert } from 'lucide-react';
import StatusMessage from '@keyringjs/ui-react/components/status-message';
import { Alert, AlertDescription, AlertTitle } from '@keyringjs/ui-react/alert';
import { PlaceholderPattern } from '@keyringjs/ui-react/placeholder-pattern';
import { SignInAlerts } from '@/components/sign-in-alerts';
import { follow } from '@/keyring/navigate';
import { useNotice } from '@/keyring/notices';
import { laravelGet } from '@/lib/laravel';
import { useShared } from '@/lib/shared';
import { title } from '@/lib/title';

export const Route = createFileRoute('/_app/dashboard')({
    // Laravel's GET /dashboard has no props, but it's where Laravel says
    // whether this user may see it: verified, with a second factor.
    loader: async ({ context, location }) => {
        await follow(
            await laravelGet('/dashboard'),
            location.href,
            context.me.shared.auth.user?.id,
        );
    },
    head: ({ match }) => ({
        meta: [{ title: title('Dashboard', match.context) }],
    }),
    staticData: {
        breadcrumbs: [{ title: 'Dashboard', href: '/dashboard' }],
    },
    component: Dashboard,
});

function Dashboard() {
    const { replaceRecoveryCodes } = useShared();
    const notice = useNotice();

    return (
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6">
            <SignInAlerts />

            {replaceRecoveryCodes && (
                <Alert variant="warning">
                    <TriangleAlert />
                    <AlertTitle>Make new recovery codes</AlertTitle>
                    <AlertDescription>
                        <p>
                            One of your recovery codes has been used.{' '}
                            <Link to="/settings/security" className="underline">
                                Make a new set
                            </Link>{' '}
                            and save it, so you still have a way back in.
                        </p>
                    </AlertDescription>
                </Alert>
            )}

            {notice && <StatusMessage>{notice.message}</StatusMessage>}

            <div className="grid auto-rows-min gap-4 md:grid-cols-3">
                {[1, 2, 3].map((n) => (
                    <div
                        key={n}
                        className="relative aspect-video overflow-hidden rounded-xl border border-sidebar-border/70 dark:border-sidebar-border"
                    >
                        <PlaceholderPattern className="absolute inset-0 size-full stroke-neutral-900/20 dark:stroke-neutral-100/20" />
                    </div>
                ))}
            </div>
            <div className="relative min-h-[100vh] flex-1 overflow-hidden rounded-xl border border-sidebar-border/70 md:min-h-min dark:border-sidebar-border">
                <PlaceholderPattern className="absolute inset-0 size-full stroke-neutral-900/20 dark:stroke-neutral-100/20" />
            </div>
        </div>
    );
}
