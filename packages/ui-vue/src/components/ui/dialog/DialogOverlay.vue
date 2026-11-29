<script setup lang="ts">
import { reactiveOmit } from '@vueuse/core';
import { DialogOverlay, type DialogOverlayProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../../lib/utils';

const props = defineProps<
    DialogOverlayProps & { class?: HTMLAttributes['class'] }
>();

const delegated = reactiveOmit(props, 'class');
</script>

<template>
    <DialogOverlay
        data-slot="dialog-overlay"
        v-bind="delegated"
        :class="
            cn(
                'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-gray-950/30 backdrop-blur-[2px] dark:bg-black/70',
                props.class,
            )
        "
    />
</template>
