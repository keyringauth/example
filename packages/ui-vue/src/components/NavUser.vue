<script setup lang="ts">
import { ChevronsUpDown } from 'lucide-vue-next';
import { usePage } from '@keyringjs/ui-vue/adapter';
import UserInfo from '@keyringjs/ui-vue/components/UserInfo.vue';
import UserMenuContent from '@keyringjs/ui-vue/components/UserMenuContent.vue';
import { useIsMobile } from '@keyringjs/ui-vue/composables/useIsMobile';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@keyringjs/ui-vue/dropdown-menu';
import {
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from '@keyringjs/ui-vue/sidebar';

const page = usePage();
const { state } = useSidebar();
const isMobile = useIsMobile();
</script>

<template>
    <SidebarMenu v-if="page.props.auth.user">
        <SidebarMenuItem>
            <DropdownMenu>
                <DropdownMenuTrigger as-child>
                    <SidebarMenuButton
                        size="lg"
                        class="group text-sidebar-accent-foreground data-[state=open]:bg-sidebar-accent"
                        data-test="sidebar-menu-button"
                    >
                        <UserInfo :user="page.props.auth.user" />
                        <ChevronsUpDown class="ml-auto size-4" />
                    </SidebarMenuButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                    class="w-(--reka-dropdown-menu-trigger-width) min-w-56 rounded-lg"
                    align="end"
                    :side="
                        isMobile
                            ? 'bottom'
                            : state === 'collapsed'
                              ? 'left'
                              : 'bottom'
                    "
                >
                    <UserMenuContent :user="page.props.auth.user" />
                </DropdownMenuContent>
            </DropdownMenu>
        </SidebarMenuItem>
    </SidebarMenu>
</template>
