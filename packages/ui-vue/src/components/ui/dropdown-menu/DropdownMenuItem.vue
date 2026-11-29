<script setup lang="ts">
import { reactiveOmit } from '@vueuse/core';
import {
    DropdownMenuItem,
    useForwardPropsEmits,
    type DropdownMenuItemEmits,
    type DropdownMenuItemProps,
} from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../../lib/utils';

const props = withDefaults(
    defineProps<
        DropdownMenuItemProps & {
            class?: HTMLAttributes['class'];
            inset?: boolean;
            variant?: 'default' | 'destructive';
        }
    >(),
    { variant: 'default' },
);
const emits = defineEmits<DropdownMenuItemEmits>();

const forwarded = useForwardPropsEmits(
    reactiveOmit(props, 'class', 'inset', 'variant'),
    emits,
);
</script>

<template>
    <DropdownMenuItem
        data-slot="dropdown-menu-item"
        :data-inset="inset ? '' : undefined"
        :data-variant="variant"
        v-bind="forwarded"
        :class="
            cn(
                `relative flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[inset]:pl-8 data-[variant=destructive]:text-destructive-foreground data-[variant=destructive]:focus:bg-red-50 data-[variant=destructive]:focus:text-destructive-foreground dark:data-[variant=destructive]:focus:bg-red-400/10 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground data-[variant=destructive]:*:[svg]:!text-destructive-foreground`,
                props.class,
            )
        "
    >
        <slot />
    </DropdownMenuItem>
</template>
