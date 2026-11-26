import { AppContent } from '@keyringjs/ui-react/components/app-content';
import { AppHeader } from '@/components/app-header';
import { AppShell } from '@keyringjs/ui-react/components/app-shell';
import type { AppLayoutProps } from '@/types';

export default function AppHeaderLayout({
    children,
    breadcrumbs,
}: AppLayoutProps) {
    return (
        <AppShell variant="header">
            <AppHeader breadcrumbs={breadcrumbs} />
            <AppContent variant="header">{children}</AppContent>
        </AppShell>
    );
}
