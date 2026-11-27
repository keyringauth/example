<script setup lang="ts">
import { Primitive, type PrimitiveProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../../lib/utils';
import { sidebarMenuButtonVariants, type SidebarMenuButtonVariants } from '.';

const props = withDefaults(
    defineProps<
        PrimitiveProps & {
            variant?: SidebarMenuButtonVariants['variant'];
            size?: SidebarMenuButtonVariants['size'];
            isActive?: boolean;
            class?: HTMLAttributes['class'];
        }
    >(),
    { as: 'button', variant: 'default', size: 'default', isActive: false },
);
</script>

<template>
    <Primitive
        data-slot="sidebar-menu-button"
        data-sidebar="menu-button"
        :data-size="size"
        :data-active="isActive"
        :as="as"
        :as-child="asChild"
        :class="cn(sidebarMenuButtonVariants({ variant, size }), props.class)"
    >
        <slot />
    </Primitive>
</template>
