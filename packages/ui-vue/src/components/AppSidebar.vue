<script setup lang="ts">
import { BookOpen, LayoutGrid } from 'lucide-vue-next';
import { Link } from '@keyringjs/ui-vue/adapter';
import AppLogo from '@keyringjs/ui-vue/components/AppLogo.vue';
import NavFooter from '@keyringjs/ui-vue/components/NavFooter.vue';
import NavMain from '@keyringjs/ui-vue/components/NavMain.vue';
import NavUser from '@keyringjs/ui-vue/components/NavUser.vue';
import { dashboard } from '@keyringjs/ui-vue/routes';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@keyringjs/ui-vue/sidebar';
import type { NavItem } from '@keyringjs/ui-vue/types';

const mainNavItems: NavItem[] = [
    {
        title: 'Dashboard',
        href: dashboard(),
        icon: LayoutGrid,
    },
];

const footerNavItems: NavItem[] = [
    {
        title: 'Keyring docs',
        href: 'https://github.com/keyringphp/keyring/tree/main/docs',
        icon: BookOpen,
    },
];
</script>

<template>
    <Sidebar collapsible="icon" variant="inset">
        <SidebarHeader>
            <SidebarMenu>
                <SidebarMenuItem>
                    <SidebarMenuButton size="lg" as-child>
                        <Link :href="dashboard()" prefetch>
                            <AppLogo />
                        </Link>
                    </SidebarMenuButton>
                </SidebarMenuItem>
            </SidebarMenu>
        </SidebarHeader>

        <SidebarContent>
            <NavMain :items="mainNavItems" />
        </SidebarContent>

        <SidebarFooter>
            <NavFooter :items="footerNavItems" class="mt-auto" />
            <NavUser />
        </SidebarFooter>
    </Sidebar>
</template>
