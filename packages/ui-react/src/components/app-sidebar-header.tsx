import type { ReactNode } from 'react';
import { SidebarTrigger } from '@keyringjs/ui-react/sidebar';

/**
 * The bar above a page: the sidebar's toggle, then `children`, the app's
 * breadcrumbs (which link with its router).
 */
export function AppSidebarHeader({ children }: { children?: ReactNode }) {
    return (
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
            <div className="flex items-center gap-2">
                <SidebarTrigger className="-ml-1 text-muted-foreground" />
                {children}
            </div>
        </header>
    );
}
