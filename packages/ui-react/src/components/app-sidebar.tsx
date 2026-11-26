import { Link } from '@keyringjs/ui-react/adapter';
import { BookOpen, LayoutGrid } from 'lucide-react';
import AppLogo from '@keyringjs/ui-react/components/app-logo';
import { NavFooter } from '@keyringjs/ui-react/components/nav-footer';
import { NavMain } from '@keyringjs/ui-react/components/nav-main';
import { NavUser } from '@keyringjs/ui-react/components/nav-user';
import { sidebarLinks } from '@keyringjs/ui-react/demo/nav'; // @monorepo-only
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@keyringjs/ui-react/sidebar';
import { dashboard } from '@keyringjs/ui-react/routes';
import type { NavItem } from '@keyringjs/ui-react/types';

const mainNavItems: NavItem[] = [
    {
        title: 'Dashboard',
        href: dashboard(),
        icon: LayoutGrid,
    },
];

const footerNavItems: NavItem[] = [
    ...sidebarLinks, // @monorepo-only
    {
        title: 'Keyring docs',
        href: 'https://keyringphp.com/docs',
        icon: BookOpen,
    },
];

export function AppSidebar() {
    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href={dashboard()} prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <NavMain items={mainNavItems} />
            </SidebarContent>

            <SidebarFooter>
                <NavFooter items={footerNavItems} className="mt-auto" />
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
