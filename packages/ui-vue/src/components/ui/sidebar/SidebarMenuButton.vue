<script setup lang="ts">
import { reactiveOmit } from '@vueuse/core';
import { TooltipTrigger, type PrimitiveProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
// reka's own trigger: the wrapper's data-slot would win over the button's.
import { Tooltip, TooltipContent } from '../tooltip';
import type { SidebarMenuButtonVariants } from '.';
import SidebarMenuButtonChild from './SidebarMenuButtonChild.vue';
import { useSidebar } from './utils';

defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        PrimitiveProps & {
            variant?: SidebarMenuButtonVariants['variant'];
            size?: SidebarMenuButtonVariants['size'];
            isActive?: boolean;
            /** Shown beside the button while the sidebar is collapsed. */
            tooltip?: string;
            class?: HTMLAttributes['class'];
        }
    >(),
    { as: 'button', variant: 'default', size: 'default', isActive: false },
);

const { isMobile, state } = useSidebar();
const delegated = reactiveOmit(props, 'tooltip');
</script>

<template>
    <SidebarMenuButtonChild
        v-if="!tooltip"
        v-bind="{ ...delegated, ...$attrs }"
    >
        <slot />
    </SidebarMenuButtonChild>

    <Tooltip v-else>
        <TooltipTrigger as-child>
            <SidebarMenuButtonChild v-bind="{ ...delegated, ...$attrs }">
                <slot />
            </SidebarMenuButtonChild>
        </TooltipTrigger>
        <TooltipContent
            side="right"
            align="center"
            :hidden="state !== 'collapsed' || isMobile"
        >
            {{ tooltip }}
        </TooltipContent>
    </Tooltip>
</template>
