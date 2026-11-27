<script setup lang="ts">
import AppearanceTabs from '@keyringjs/ui-vue/components/AppearanceTabs.vue';
import {
    InsetCard,
    InsetCardBody,
    InsetCardDescription,
    InsetCardHeader,
    InsetCardTitle,
} from '@keyringjs/ui-vue/inset-card';
import { definePageMeta } from '#imports';
import { loadPage, usePageTitle } from '~/lib/page';

/**
 * Settings → Appearance, the Inertia app's page. The theme is kept in the
 * browser, so GET /settings/appearance has no props: it's only where
 * Laravel says whether this user may see the page.
 */
definePageMeta({
    middleware: [loadPage('/settings/appearance')],
    breadcrumbs: [
        { title: 'Appearance settings', href: '/settings/appearance' },
    ],
});

usePageTitle('Appearance settings');
</script>

<template>
    <h1 class="sr-only">Appearance settings</h1>

    <InsetCard aria-labelledby="appearance">
        <InsetCardHeader>
            <div>
                <InsetCardTitle id="appearance">
                    Appearance settings
                </InsetCardTitle>
                <InsetCardDescription>
                    Update the appearance settings for your account
                </InsetCardDescription>
            </div>
        </InsetCardHeader>
        <InsetCardBody class="p-4">
            <AppearanceTabs />
        </InsetCardBody>
    </InsetCard>
</template>
