<script setup lang="ts">
import { definePageMeta } from '#imports';
import { redirectTo } from '~/lib/redirect';

/** Laravel's GET /settings is a 404 in headless mode: this is the frontend's. */
definePageMeta({
    middleware: [() => redirectTo('/settings/profile')],
});
</script>

<template>
    <div />
</template>
