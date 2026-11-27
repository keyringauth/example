<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '../../../lib/utils';

const props = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
    <p
        data-slot="inset-card-description"
        :class="
            cn(
                'text-muted-foreground mt-0.5 text-[13px] leading-5',
                props.class,
            )
        "
    >
        <slot />
    </p>
</template>
