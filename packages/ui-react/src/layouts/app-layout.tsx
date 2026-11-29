import AppLayoutTemplate from '@keyringjs/ui-react/layouts/app/app-sidebar-layout';
import type { BreadcrumbItem } from '@keyringjs/ui-react/types';

export default function AppLayout({
    breadcrumbs = [],
    children,
}: {
    breadcrumbs?: BreadcrumbItem[];
    children: React.ReactNode;
}) {
    return (
        <AppLayoutTemplate breadcrumbs={breadcrumbs}>
            {children}
        </AppLayoutTemplate>
    );
}
