<script setup lang="ts">
import { reactiveOmit } from '@vueuse/core';
import { DialogTitle, type DialogTitleProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../../lib/utils';

const props = defineProps<
    DialogTitleProps & { class?: HTMLAttributes['class'] }
>();

const delegated = reactiveOmit(props, 'class');
</script>

<template>
    <DialogTitle
        data-slot="sheet-title"
        v-bind="delegated"
        :class="cn('text-foreground font-semibold', props.class)"
    >
        <slot />
    </DialogTitle>
</template>
