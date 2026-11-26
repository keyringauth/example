import type { ReactNode } from 'react';
import { AppContent } from '@keyringjs/ui-react/components/app-content';
import { AppShell } from '@/components/app-shell';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { AppSidebar } from '@/components/app-sidebar';
import { AppSidebarHeader } from '@keyringjs/ui-react/components/app-sidebar-header';
import type { BreadcrumbItem } from '@/lib/types';

/** The Inertia app's app-sidebar-layout. */
export default function AppLayout({
    children,
    breadcrumbs = [],
}: {
    children: ReactNode;
    breadcrumbs?: BreadcrumbItem[];
}) {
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
