import { useSignOut } from '@/keyring/sign-out';
import { useShared } from '@/lib/shared';
import { ChevronsUpDown } from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@keyringjs/ui-react/dropdown-menu';
import {
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from '@keyringjs/ui-react/sidebar';
import { UserInfo } from '@keyringjs/ui-react/components/user-info';
import { UserMenuContent } from '@/components/user-menu-content';
import { useIsMobile } from '@keyringjs/ui-react/hooks/use-mobile';

export function NavUser() {
    const { auth } = useShared();
    const { state } = useSidebar();
    const isMobile = useIsMobile();
    const { signOut, error } = useSignOut();

    if (!auth.user) {
        return null;
    }

    return (
        <SidebarMenu>
            <SidebarMenuItem>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <SidebarMenuButton
                            size="lg"
                            className="group text-sidebar-accent-foreground data-[state=open]:bg-sidebar-accent"
                            data-test="sidebar-menu-button"
                        >
                            <UserInfo user={auth.user} />
                            <ChevronsUpDown className="ml-auto size-4" />
                        </SidebarMenuButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                        className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
                        align="end"
                        side={
                            isMobile
                                ? 'bottom'
                                : state === 'collapsed'
                                  ? 'left'
                                  : 'bottom'
                        }
                    >
                        <UserMenuContent user={auth.user} onSignOut={signOut} />
                    </DropdownMenuContent>
                </DropdownMenu>
                {error && (
                    <p
                        role="alert"
                        className="px-2 pt-1 text-xs text-red-600 dark:text-red-400"
                    >
                        {error}
                    </p>
                )}
            </SidebarMenuItem>
        </SidebarMenu>
    );
}
