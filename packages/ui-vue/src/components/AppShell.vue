<script setup lang="ts">
import { usePage } from '@keyringjs/ui-vue/adapter';
import { SidebarProvider } from '@keyringjs/ui-vue/sidebar';
import type { AppVariant } from '@keyringjs/ui-vue/types';

withDefaults(defineProps<{ variant?: AppVariant }>(), { variant: 'sidebar' });

const page = usePage();
</script>

<template>
    <div v-if="variant === 'header'" class="flex min-h-screen w-full flex-col">
        <slot />
    </div>
    <SidebarProvider v-else :default-open="page.props.sidebarOpen">
        <slot />
    </SidebarProvider>
</template>
