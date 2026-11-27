<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { SidebarInset } from '@keyringjs/ui-vue/sidebar';
import type { AppVariant } from '@keyringjs/ui-vue/types';

const props = withDefaults(
    defineProps<{ variant?: AppVariant; class?: HTMLAttributes['class'] }>(),
    { variant: 'sidebar' },
);
</script>

<template>
    <SidebarInset v-if="variant === 'sidebar'" :class="props.class">
        <slot />
    </SidebarInset>
    <main
        v-else
        class="mx-auto flex h-full w-full max-w-7xl flex-1 flex-col gap-4 rounded-xl"
        :class="props.class"
    >
        <slot />
    </main>
</template>
