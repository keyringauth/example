import { createFileRoute, Outlet } from '@tanstack/react-router';
import { SignInAlerts } from '@/components/sign-in-alerts';
import SettingsLayout from '@keyringjs/ui-react/layouts/settings/layout';

/**
 * The settings pages, in the shared settings layout. Each page has its own
 * breadcrumb, as each Inertia settings page's `layout` does.
 */
export const Route = createFileRoute('/_app/settings')({
    component: () => (
        <SettingsLayout>
            <SignInAlerts />
            <Outlet />
        </SettingsLayout>
    ),
});
