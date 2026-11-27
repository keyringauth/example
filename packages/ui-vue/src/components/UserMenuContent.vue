<script setup lang="ts">
import { LogOut, Settings } from 'lucide-vue-next';
import { Link, router } from '@keyringjs/ui-vue/adapter';
import UserInfo from '@keyringjs/ui-vue/components/UserInfo.vue';
import { useMobileNavigation } from '@keyringjs/ui-vue/composables/useMobileNavigation';
import {
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
} from '@keyringjs/ui-vue/dropdown-menu';
import { logout } from '@keyringjs/ui-vue/routes';
import { edit } from '@keyringjs/ui-vue/routes/profile';
import type { User } from '@keyringjs/ui-vue/types';

defineProps<{ user: User }>();

const cleanup = useMobileNavigation();

function handleLogout() {
    cleanup();
    router.flushAll();
}
</script>

<template>
    <DropdownMenuLabel class="p-0 font-normal">
        <div class="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
            <UserInfo :user="user" :show-email="true" />
        </div>
    </DropdownMenuLabel>
    <DropdownMenuSeparator />
    <DropdownMenuGroup>
        <DropdownMenuItem as-child>
            <Link
                class="block w-full cursor-pointer"
                :href="edit()"
                prefetch
                @click="cleanup"
            >
                <Settings class="mr-2" />
                Settings
            </Link>
        </DropdownMenuItem>
    </DropdownMenuGroup>
    <DropdownMenuSeparator />
    <DropdownMenuItem as-child>
        <Link
            class="block w-full cursor-pointer"
            :href="logout()"
            as="button"
            data-test="logout-button"
            @click="handleLogout"
        >
            <LogOut class="mr-2" />
            Log out
        </Link>
    </DropdownMenuItem>
</template>
