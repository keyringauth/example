<script setup lang="ts">
import { useEventListener } from '@vueuse/core';
import { computed, ref, watch, type HTMLAttributes } from 'vue';
import { useIsMobile } from '@keyringjs/ui-vue/composables/useIsMobile';
import { cn } from '../../../lib/utils';
import {
    provideSidebarContext,
    SIDEBAR_COOKIE_MAX_AGE,
    SIDEBAR_COOKIE_NAME,
    SIDEBAR_KEYBOARD_SHORTCUT,
    SIDEBAR_WIDTH,
    SIDEBAR_WIDTH_ICON,
} from './utils';

const props = withDefaults(
    defineProps<{
        defaultOpen?: boolean;
        open?: boolean;
        class?: HTMLAttributes['class'];
    }>(),
    { defaultOpen: true, open: undefined },
);

const emits = defineEmits<{ 'update:open': [open: boolean] }>();

const isMobile = useIsMobile();
const openMobile = ref(false);

// This is the internal state of the sidebar. `open` and `update:open`
// control it from outside.
const internalOpen = ref(props.defaultOpen);
const open = computed({
    get: () => props.open ?? internalOpen.value,
    set: (value: boolean) => {
        internalOpen.value = value;
        emits('update:open', value);
    },
});

watch(
    () => props.open,
    (value) => {
        if (value !== undefined) {
            internalOpen.value = value;
        }
    },
);

function setOpen(value: boolean) {
    open.value = value;

    // This sets the cookie to keep the sidebar state.
    document.cookie = `${SIDEBAR_COOKIE_NAME}=${value}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}`;
}

function setOpenMobile(value: boolean) {
    openMobile.value = value;
}

// Helper to toggle the sidebar.
function toggleSidebar() {
    return isMobile.value
        ? setOpenMobile(!openMobile.value)
        : setOpen(!open.value);
}

// Adds a keyboard shortcut to toggle the sidebar.
useEventListener('keydown', (event: KeyboardEvent) => {
    if (
        event.key === SIDEBAR_KEYBOARD_SHORTCUT &&
        (event.metaKey || event.ctrlKey)
    ) {
        event.preventDefault();
        toggleSidebar();
    }
});

// We add a state so that we can do data-state="expanded" or "collapsed".
// This makes it easier to style the sidebar with Tailwind classes.
const state = computed(() => (open.value ? 'expanded' : 'collapsed'));

provideSidebarContext({
    state,
    open,
    setOpen,
    isMobile,
    openMobile,
    setOpenMobile,
    toggleSidebar,
});
</script>

<template>
    <div
        data-slot="sidebar-wrapper"
        :style="{
            '--sidebar-width': SIDEBAR_WIDTH,
            '--sidebar-width-icon': SIDEBAR_WIDTH_ICON,
        }"
        :class="
            cn(
                'group/sidebar-wrapper has-data-[variant=inset]:bg-sidebar flex min-h-svh w-full',
                props.class,
            )
        "
    >
        <slot />
    </div>
</template>
