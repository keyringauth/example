<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '../../../lib/utils';

const props = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
    <div
        data-slot="inset-card-body"
        :class="cn('bg-card shadow-inset rounded-lg', props.class)"
    >
        <slot />
    </div>
</template>
