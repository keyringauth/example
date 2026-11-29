<script setup lang="ts">
import { Toaster as Sonner } from 'vue-sonner';
import 'vue-sonner/style.css';
import { useAppearance } from '@keyringjs/ui-vue/composables/useAppearance';

/**
 * The toaster, as the Inertia app has it (components/ui/sonner.tsx),
 * without Inertia's flashed toasts: Keyring's messages come back in its
 * answers here, and the pages show them.
 */
const { appearance } = useAppearance();
</script>

<template>
    <Sonner
        :theme="appearance"
        class="toaster group"
        position="bottom-right"
        :style="{
            '--normal-bg': 'var(--popover)',
            '--normal-text': 'var(--popover-foreground)',
            '--normal-border': 'var(--border)',
        }"
    />
</template>
