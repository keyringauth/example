import {
    createFileRoute,
    Outlet,
    redirect,
    useMatches,
} from '@tanstack/react-router';
import { setNotice } from '@/keyring/notices';
import AppLayout from '@keyringjs/ui-react/layouts/app-layout';

/**
 * The pages that need a session. A guest goes to the login page, which
 * brings them back here afterwards. When Keyring has just ended the session,
 * its message goes with them.
 */
export const Route = createFileRoute('/_app')({
    beforeLoad: async ({ context, location }) => {
        if (!context.me.shared.auth.user) {
            if (context.me.signedOut) {
                await setNotice({ message: context.me.signedOut });
            }

            throw redirect({
                href: `/login?${new URLSearchParams({ redirect: location.href })}`,
            });
        }
    },
    component: AppPage,
});

function AppPage() {
    // The deepest page's, as an Inertia page's `layout` gives them.
    const breadcrumbs = useMatches({
        select: (matches) =>
            matches.findLast((match) => match.staticData.breadcrumbs)
                ?.staticData.breadcrumbs ?? [],
    });

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Outlet />
        </AppLayout>
    );
}
