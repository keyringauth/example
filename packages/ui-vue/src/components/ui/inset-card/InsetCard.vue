<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '../../../lib/utils';

const props = withDefaults(
    defineProps<{ class?: HTMLAttributes['class']; wash?: boolean }>(),
    { wash: false },
);
</script>

<template>
    <section
        data-slot="inset-card"
        :class="
            cn(
                'bg-tint shadow-card flex flex-col gap-1 rounded-xl p-1',
                wash && 'bg-wash',
                props.class,
            )
        "
    >
        <slot />
    </section>
</template>
