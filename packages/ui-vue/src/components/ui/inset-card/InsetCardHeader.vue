<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '../../../lib/utils';

const props = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
    <div
        data-slot="inset-card-header"
        :class="
            cn(
                'flex flex-col gap-3 px-3 pt-2.5 pb-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4',
                props.class,
            )
        "
    >
        <slot />
    </div>
</template>
