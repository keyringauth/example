<script setup lang="ts">
import AuthLayoutTemplate from '@keyringjs/ui-vue/layouts/auth/AuthSimpleLayout.vue';

withDefaults(defineProps<{ title?: string; description?: string }>(), {
    title: '',
    description: '',
});
</script>

<template>
    <AuthLayoutTemplate :title="title" :description="description">
        <slot />
    </AuthLayoutTemplate>
</template>
