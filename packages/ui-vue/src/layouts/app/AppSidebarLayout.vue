<script setup lang="ts">
import AppContent from '@keyringjs/ui-vue/components/AppContent.vue';
import AppShell from '@keyringjs/ui-vue/components/AppShell.vue';
import AppSidebar from '@keyringjs/ui-vue/components/AppSidebar.vue';
import AppSidebarHeader from '@keyringjs/ui-vue/components/AppSidebarHeader.vue';
import Breadcrumbs from '@keyringjs/ui-vue/components/Breadcrumbs.vue';
import type { BreadcrumbItem } from '@keyringjs/ui-vue/types';

withDefaults(defineProps<{ breadcrumbs?: BreadcrumbItem[] }>(), {
    breadcrumbs: () => [],
});
</script>

<template>
    <AppShell variant="sidebar">
        <AppSidebar />
        <AppContent variant="sidebar" class="min-w-0 overflow-x-clip">
            <AppSidebarHeader>
                <Breadcrumbs :breadcrumbs="breadcrumbs" />
            </AppSidebarHeader>
            <slot />
        </AppContent>
    </AppShell>
</template>
