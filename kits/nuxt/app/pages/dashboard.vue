<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next';
import { Alert, AlertDescription, AlertTitle } from '@keyringjs/ui-vue/alert';
import StatusMessage from '@keyringjs/ui-vue/components/StatusMessage.vue';
import { PlaceholderPattern } from '@keyringjs/ui-vue/placeholder-pattern';
import { NuxtLink } from '#components';
import { definePageMeta } from '#imports';
import SignInAlerts from '~/components/SignInAlerts.vue';
import { useNotice } from '~/keyring/notices';
import { useShared } from '~/lib/me';
import { loadPage, usePageTitle } from '~/lib/page';

definePageMeta({
    layout: 'app',
    // Laravel's GET /dashboard has no props, but it's where Laravel says
    // whether this user may see it: verified, with a second factor.
    middleware: ['auth', loadPage('/dashboard')],
    breadcrumbs: [{ title: 'Dashboard', href: '/dashboard' }],
});

usePageTitle('Dashboard');

const shared = useShared();
const notice = useNotice();
</script>

<template>
    <div
        class="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6"
    >
        <SignInAlerts />

        <Alert v-if="shared.replaceRecoveryCodes" variant="warning">
            <TriangleAlert />
            <AlertTitle>Make new recovery codes</AlertTitle>
            <AlertDescription>
                <p>
                    One of your recovery codes has been used.
                    <NuxtLink to="/settings/security" class="underline"
                        >Make a new set</NuxtLink
                    >
                    and save it, so you still have a way back in.
                </p>
            </AlertDescription>
        </Alert>

        <StatusMessage v-if="notice">{{ notice.message }}</StatusMessage>

        <div class="grid auto-rows-min gap-4 md:grid-cols-3">
            <div
                v-for="n in 3"
                :key="n"
                class="relative aspect-video overflow-hidden rounded-xl border border-sidebar-border/70 dark:border-sidebar-border"
            >
                <PlaceholderPattern
                    class="absolute inset-0 size-full stroke-neutral-900/20 dark:stroke-neutral-100/20"
                />
            </div>
        </div>
        <div
            class="relative min-h-[100vh] flex-1 overflow-hidden rounded-xl border border-sidebar-border/70 md:min-h-min dark:border-sidebar-border"
        >
            <PlaceholderPattern
                class="absolute inset-0 size-full stroke-neutral-900/20 dark:stroke-neutral-100/20"
            />
        </div>
    </div>
</template>
