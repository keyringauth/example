<script setup lang="ts">
import type { NuxtError } from '#app';
import { Button } from '@keyringjs/ui-vue/button';
import { clearError, useHead } from '#imports';

/**
 * Nuxt's error page, for a page that couldn't load: Laravel answered
 * something no page goes on from (lib/page.ts' loadPage()), or nothing
 * answered at all. It doesn't need /api/me, which may be what failed.
 */
const props = defineProps<{ error: NuxtError }>();

useHead({ title: 'Something went wrong' });
</script>

<template>
    <div
        class="flex min-h-svh flex-col items-center justify-center bg-auth-backdrop px-4 py-10 sm:px-6"
    >
        <main
            class="w-full max-w-[400px] space-y-4 rounded-2xl bg-card p-6 text-center text-card-foreground shadow-dialog sm:p-8"
        >
            <h1 class="text-xl font-medium tracking-tight">
                Something went wrong
            </h1>
            <p class="text-sm text-balance text-muted-foreground">
                {{ props.error.statusMessage || props.error.message }}
            </p>
            <Button variant="outline" @click="clearError({ redirect: '/' })">
                Go to the front page
            </Button>
        </main>
    </div>
</template>
