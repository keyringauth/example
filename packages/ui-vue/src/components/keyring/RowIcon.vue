<script setup lang="ts">
import type { Component } from 'vue';

/** A list row's icon, on a small raised disc. */
defineProps<{ icon: Component }>();
</script>

<template>
    <span
        class="flex size-8 shrink-0 items-center justify-center rounded-full bg-tint text-muted-foreground shadow-raised"
    >
        <component :is="icon" class="size-4" aria-hidden="true" />
    </span>
</template>
