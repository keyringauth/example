<script setup lang="ts">
withDefaults(
    defineProps<{
        title: string;
        description?: string;
        variant?: 'default' | 'small';
    }>(),
    { variant: 'default' },
);
</script>

<template>
    <header :class="variant === 'small' ? '' : 'mb-6 space-y-1'">
        <h2
            :class="
                variant === 'small'
                    ? 'mb-0.5 text-base font-medium'
                    : 'text-xl font-medium tracking-tight'
            "
        >
            {{ title }}
        </h2>
        <p v-if="description" class="text-sm text-muted-foreground">
            {{ description }}
        </p>
    </header>
</template>
