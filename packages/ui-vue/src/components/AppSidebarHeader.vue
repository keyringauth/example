<script setup lang="ts">
import { SidebarTrigger } from '@keyringjs/ui-vue/sidebar';

/**
 * The bar above a page: the sidebar's toggle, then the default slot, the
 * app's breadcrumbs (which link with its router).
 */
</script>

<template>
    <header class="flex h-14 shrink-0 items-center gap-2 border-b px-4">
        <div class="flex items-center gap-2">
            <SidebarTrigger class="-ml-1 text-muted-foreground" />
            <slot />
        </div>
    </header>
</template>
