import { AppContent } from '@keyringjs/ui-react/components/app-content';
import { AppShell } from '@keyringjs/ui-react/components/app-shell';
import { AppSidebar } from '@keyringjs/ui-react/components/app-sidebar';
import { AppSidebarHeader } from '@keyringjs/ui-react/components/app-sidebar-header';
import { Breadcrumbs } from '@keyringjs/ui-react/components/breadcrumbs';
import type { AppLayoutProps } from '@keyringjs/ui-react/types';

export default function AppSidebarLayout({
    children,
    breadcrumbs = [],
}: AppLayoutProps) {
    return (
        <AppShell variant="sidebar">
            <AppSidebar />
            <AppContent variant="sidebar" className="min-w-0 overflow-x-clip">
                <AppSidebarHeader>
                    <Breadcrumbs breadcrumbs={breadcrumbs} />
                </AppSidebarHeader>
                {children}
            </AppContent>
        </AppShell>
    );
}
