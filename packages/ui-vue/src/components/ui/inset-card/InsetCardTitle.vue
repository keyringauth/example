<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '../../../lib/utils';

const props = withDefaults(
    defineProps<{ class?: HTMLAttributes['class']; as?: 'h2' | 'h3' }>(),
    { as: 'h2' },
);
</script>

<template>
    <component
        :is="as"
        data-slot="inset-card-title"
        :class="cn('text-sm font-medium text-foreground', props.class)"
    >
        <slot />
    </component>
</template>
