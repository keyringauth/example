import { watch } from 'vue';
import { provideAdapter } from '@keyringjs/ui-vue/adapter';
import { defineNuxtPlugin, useRouter } from '#imports';
import { setSignedInUser } from '~/keyring/notices';
import { useMe } from '~/lib/me';
import { adapterFor, forgetFlashUnless } from '~/lib/router-adapter';

/**
 * Gives the shared components this app's router (lib/router-adapter.ts),
 * for every page, on the server and in the browser.
 */
export default defineNuxtPlugin({
    name: 'keyring-adapter',
    setup(nuxtApp) {
        const router = useRouter();

        provideAdapter(nuxtApp.vueApp, adapterFor(router));

        if (import.meta.client) {
            const me = useMe();

            // A flash is for the page it was flashed to.
            watch(
                () => router.currentRoute.value.fullPath,
                (href) => forgetFlashUnless(href),
            );

            // Who the intended page a hold kept is checked against.
            watch(
                () => me.value?.shared.auth.user?.id ?? null,
                (user) => setSignedInUser(user),
                { immediate: true },
            );
        }
    },
});
