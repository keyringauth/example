<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '../../../lib/utils';

const props = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
    <ul
        data-slot="inset-card-list"
        :class="
            cn(
                'bg-card shadow-inset divide-border/70 divide-y rounded-lg',
                props.class,
            )
        "
    >
        <slot />
    </ul>
</template>
