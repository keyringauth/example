<script setup lang="ts">
import { reactiveOmit } from '@vueuse/core';
import { DropdownMenuLabel, type DropdownMenuLabelProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../../lib/utils';

const props = defineProps<
    DropdownMenuLabelProps & {
        class?: HTMLAttributes['class'];
        inset?: boolean;
    }
>();

const delegated = reactiveOmit(props, 'class', 'inset');
</script>

<template>
    <DropdownMenuLabel
        data-slot="dropdown-menu-label"
        :data-inset="inset ? '' : undefined"
        v-bind="delegated"
        :class="
            cn('px-2 py-1.5 text-sm font-medium data-[inset]:pl-8', props.class)
        "
    >
        <slot />
    </DropdownMenuLabel>
</template>
