<script setup lang="ts">
import { computed } from 'vue';
import type { BreadcrumbItem } from '@keyringjs/ui-vue/types';
import AppLayout from '@keyringjs/ui-vue/layouts/AppLayout.vue';
import { useRoute } from '#imports';

/**
 * The pages that need a session, in the app's sidebar layout. Each page
 * names its own breadcrumbs (`breadcrumbs` in definePageMeta), as an
 * Inertia page's `layout` gives them.
 */
const route = useRoute();
const breadcrumbs = computed(
    () => (route.meta.breadcrumbs as BreadcrumbItem[] | undefined) ?? [],
);
</script>

<template>
    <AppLayout :breadcrumbs="breadcrumbs">
        <slot />
    </AppLayout>
</template>
