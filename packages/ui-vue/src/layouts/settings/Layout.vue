<script setup lang="ts">
import { Link } from '@keyringjs/ui-vue/adapter';
import Heading from '@keyringjs/ui-vue/components/Heading.vue';
import { useCurrentUrl } from '@keyringjs/ui-vue/composables/useCurrentUrl';
import { toUrl } from '@keyringjs/ui-vue/lib/url';
import { edit as editAppearance } from '@keyringjs/ui-vue/routes/appearance';
import { edit } from '@keyringjs/ui-vue/routes/profile';
import { edit as editSecurity } from '@keyringjs/ui-vue/routes/security';
import type { NavItem } from '@keyringjs/ui-vue/types';
import { cn } from '@keyringjs/ui-vue/utils';

const sidebarNavItems: NavItem[] = [
    {
        title: 'Profile',
        href: edit(),
        icon: null,
    },
    {
        title: 'Security',
        href: editSecurity(),
        icon: null,
    },
    {
        title: 'Appearance',
        href: editAppearance(),
        icon: null,
    },
];

const { isCurrentOrParentUrl } = useCurrentUrl();
</script>

<template>
    <div class="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6">
        <Heading
            title="Settings"
            description="Manage your profile and account settings"
        />

        <div class="flex flex-col gap-6 lg:flex-row lg:gap-10">
            <aside class="w-full lg:w-44 lg:shrink-0">
                <nav
                    class="-mx-1 flex gap-1 overflow-x-auto p-1 lg:flex-col"
                    aria-label="Settings"
                >
                    <Link
                        v-for="(item, index) in sidebarNavItems"
                        :key="`${toUrl(item.href)}-${index}`"
                        :href="item.href"
                        :aria-current="
                            isCurrentOrParentUrl(item.href) ? 'page' : undefined
                        "
                        :class="
                            cn(
                                'flex h-8 shrink-0 items-center gap-2 rounded-md px-3 text-sm text-sidebar-foreground transition-[background-color,color,box-shadow] duration-150 ease-out-quint outline-none hover:bg-sidebar-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring',
                                isCurrentOrParentUrl(item.href) &&
                                    'bg-raised font-medium text-foreground shadow-raised hover:bg-raised',
                            )
                        "
                    >
                        <component
                            :is="item.icon"
                            v-if="item.icon"
                            class="size-4"
                        />
                        {{ item.title }}
                    </Link>
                </nav>
            </aside>

            <div class="min-w-0 flex-1 lg:max-w-2xl">
                <section class="space-y-6"><slot /></section>
            </div>
        </div>
    </div>
</template>
