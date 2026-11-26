import { createFileRoute, Outlet } from '@tanstack/react-router';
import { SignInAlerts } from '@/components/sign-in-alerts';
import SettingsLayout from '@/layouts/settings-layout';

export const Route = createFileRoute('/_app/settings')({
    staticData: {
        breadcrumbs: [{ title: 'Settings', href: '/settings/profile' }],
    },
    component: () => (
        <SettingsLayout>
            <SignInAlerts />
            <Outlet />
        </SettingsLayout>
    ),
});
