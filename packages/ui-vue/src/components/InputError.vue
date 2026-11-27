<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '@keyringjs/ui-vue/utils';

const props = defineProps<{
    message?: string | null;
    class?: HTMLAttributes['class'];
}>();
</script>

<template>
    <p
        v-if="message"
        :class="cn('text-sm text-red-600 dark:text-red-400', props.class)"
    >
        {{ message }}
    </p>
</template>
