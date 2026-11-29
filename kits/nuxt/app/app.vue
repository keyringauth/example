<script setup lang="ts">
import { onMounted } from 'vue';
import { initializeTheme } from '@keyringjs/ui-vue/composables/useAppearance';
import { TooltipProvider } from '@keyringjs/ui-vue/tooltip';
import { useHead } from '#imports';
import Toaster from '~/components/Toaster.vue';
import { useMe } from '~/lib/me';
import { title } from '~/lib/title';

/**
 * Before the page paints: dark mode from the appearance the user chose
 * (useAppearance keeps it in localStorage), or the system's.
 */
const themeScript = `(function () {
    try {
        var appearance = localStorage.getItem('appearance') || 'system';
        var dark = appearance === 'dark' || (appearance === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
        document.documentElement.classList.toggle('dark', dark);
        document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
    } catch (e) {}
})();`;

const me = useMe();

useHead({
    title: () => title(undefined, me.value?.shared.name),
    script: [{ innerHTML: themeScript, tagPriority: 'critical' }],
    style: [
        {
            innerHTML:
                'html { background-color: #ffffff; } html.dark { background-color: #17181c; }',
            tagPriority: 'critical',
        },
    ],
});

onMounted(() => initializeTheme());
</script>

<template>
    <TooltipProvider :delay-duration="0">
        <NuxtLayout>
            <NuxtPage />
        </NuxtLayout>
        <Toaster />
    </TooltipProvider>
</template>
