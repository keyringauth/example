import type { ReactNode } from 'react';
import { SidebarProvider } from '@keyringjs/ui-react/sidebar';
import { useShared } from '@/lib/shared';

type Props = {
    children: ReactNode;
    variant?: 'header' | 'sidebar';
};

export function AppShell({ children, variant = 'sidebar' }: Props) {
    const isOpen = useShared().sidebarOpen;

    if (variant === 'header') {
        return (
            <div className="flex min-h-screen w-full flex-col">{children}</div>
        );
    }

    return <SidebarProvider defaultOpen={isOpen}>{children}</SidebarProvider>;
}
