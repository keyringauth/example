<script setup lang="ts">
import { reactiveOmit } from '@vueuse/core';
import {
    DropdownMenuSeparator,
    type DropdownMenuSeparatorProps,
} from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../../lib/utils';

const props = defineProps<
    DropdownMenuSeparatorProps & { class?: HTMLAttributes['class'] }
>();

const delegated = reactiveOmit(props, 'class');
</script>

<template>
    <DropdownMenuSeparator
        data-slot="dropdown-menu-separator"
        v-bind="delegated"
        :class="cn('bg-border -mx-1 my-1 h-px', props.class)"
    />
</template>
