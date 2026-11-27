<script setup lang="ts">
import { PanelLeftCloseIcon, PanelLeftOpenIcon } from 'lucide-vue-next';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../../lib/utils';
import { Button } from '../button';
import { useSidebar } from './utils';

const props = defineProps<{ class?: HTMLAttributes['class'] }>();

const { toggleSidebar, isMobile, state } = useSidebar();
</script>

<template>
    <Button
        data-sidebar="trigger"
        data-slot="sidebar-trigger"
        variant="ghost"
        size="icon"
        :class="cn('h-7 w-7', props.class)"
        @click="toggleSidebar"
    >
        <PanelLeftOpenIcon v-if="isMobile || state === 'collapsed'" />
        <PanelLeftCloseIcon v-else />
        <span class="sr-only">Toggle sidebar</span>
    </Button>
</template>
