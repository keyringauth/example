import AppLayout from '@keyringjs/ui-react/layouts/app-layout';
import AuthLayout from '@keyringjs/ui-react/layouts/auth-layout';
import SettingsLayout from '@keyringjs/ui-react/layouts/settings/layout';

/**
 * The layout each page is rendered in (createInertiaApp's `layout`, in
 * app.tsx): none for the welcome page, which has its own header. A page's
 * own `layout` is passed to these as props, like the dashboard's
 * breadcrumbs.
 */
export function pageLayout(name: string) {
    switch (true) {
        case name === 'welcome':
            return null;
        case name.startsWith('auth/'):
            return AuthLayout;
        case name.startsWith('settings/'):
            return [AppLayout, SettingsLayout];
        default:
            return AppLayout;
    }
}
