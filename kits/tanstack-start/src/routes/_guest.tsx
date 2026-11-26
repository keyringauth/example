import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { localPath } from '@/lib/local-path';

/**
 * Keyring's sign-in and registration routes are only for guests: Laravel
 * redirects a signed-in request to them rather than answering it. So a
 * signed-in user is sent on before these pages load anything.
 */
export const Route = createFileRoute('/_guest')({
    beforeLoad: ({ context, location }) => {
        if (context.me.shared.auth.user) {
            throw redirect({
                href:
                    localPath(
                        new URLSearchParams(location.searchStr).get('redirect'),
                    ) ?? '/dashboard',
            });
        }
    },
    component: Outlet,
});
