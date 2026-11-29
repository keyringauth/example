<script setup lang="ts">
import AppLayoutTemplate from '@keyringjs/ui-vue/layouts/app/AppSidebarLayout.vue';
import type { BreadcrumbItem } from '@keyringjs/ui-vue/types';

withDefaults(defineProps<{ breadcrumbs?: BreadcrumbItem[] }>(), {
    breadcrumbs: () => [],
});
</script>

<template>
    <AppLayoutTemplate :breadcrumbs="breadcrumbs">
        <slot />
    </AppLayoutTemplate>
</template>
