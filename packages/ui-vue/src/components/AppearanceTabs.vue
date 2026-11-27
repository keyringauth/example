<script setup lang="ts">
import { Monitor, Moon, Sun } from 'lucide-vue-next';
import type { Component, HTMLAttributes } from 'vue';
import {
    useAppearance,
    type Appearance,
} from '@keyringjs/ui-vue/composables/useAppearance';
import { cn } from '@keyringjs/ui-vue/utils';

const props = defineProps<{ class?: HTMLAttributes['class'] }>();

const { appearance, updateAppearance } = useAppearance();

const tabs: { value: Appearance; icon: Component; label: string }[] = [
    { value: 'light', icon: Sun, label: 'Light' },
    { value: 'dark', icon: Moon, label: 'Dark' },
    { value: 'system', icon: Monitor, label: 'System' },
];
</script>

<template>
    <div
        :class="
            cn(
                'inline-flex gap-1 rounded-lg bg-muted p-1 inset-ring inset-ring-border/60',
                props.class,
            )
        "
    >
        <button
            v-for="{ value, icon, label } in tabs"
            :key="value"
            :aria-pressed="appearance === value"
            :class="
                cn(
                    'flex h-8 items-center rounded-md px-3.5 transition-[background-color,color,box-shadow] duration-150 ease-out-quint outline-none focus-visible:outline-2 focus-visible:outline-ring',
                    appearance === value
                        ? 'bg-raised font-medium text-foreground shadow-raised'
                        : 'text-muted-foreground hover:text-foreground',
                )
            "
            @click="updateAppearance(value)"
        >
            <component :is="icon" class="-ml-1 h-4 w-4" />
            <span class="ml-1.5 text-sm">{{ label }}</span>
        </button>
    </div>
</template>
