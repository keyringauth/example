<script setup lang="ts">
import SettingsLayout from '@keyringjs/ui-vue/layouts/settings/Layout.vue';
import { NuxtPage } from '#components';
import { definePageMeta } from '#imports';
import SignInAlerts from '~/components/SignInAlerts.vue';

/**
 * The settings pages, in the shared settings layout. Each page has its own
 * breadcrumb, as each Inertia settings page's `layout` does.
 */
definePageMeta({ layout: 'app', middleware: ['auth'] });
</script>

<template>
    <SettingsLayout>
        <SignInAlerts />
        <NuxtPage />
    </SettingsLayout>
</template>
