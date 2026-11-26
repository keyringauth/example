import { usePage } from '@keyringjs/ui-react/adapter';
import type { ReactNode } from 'react';
import { SidebarProvider } from '@keyringjs/ui-react/sidebar';
import type { AppVariant } from '@keyringjs/ui-react/types';

type Props = {
    children: ReactNode;
    variant?: AppVariant;
};

export function AppShell({ children, variant = 'sidebar' }: Props) {
    const isOpen = usePage().props.sidebarOpen;

    if (variant === 'header') {
        return (
            <div className="flex min-h-screen w-full flex-col">{children}</div>
        );
    }

    return <SidebarProvider defaultOpen={isOpen}>{children}</SidebarProvider>;
}
