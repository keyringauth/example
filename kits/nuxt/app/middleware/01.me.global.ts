import { defineNuxtRouteMiddleware } from '#imports';
import { hydrating } from '~/lib/hydrating';
import { loadFailed } from '~/lib/load-failed';
import { loadMe, useMe } from '~/lib/me';

/**
 * Every page, on the server and in the browser, starts with /api/me:
 * who's signed in, for the layouts and the guards. Loaded again on every
 * visit, as Inertia shares its props with every page. When it fails, the
 * page is Nuxt's error page (lib/load-failed.ts).
 */
export default defineNuxtRouteMiddleware(async () => {
    if (hydrating()) {
        return;
    }

    const me = useMe();

    try {
        me.value = await loadMe();
    } catch (error) {
        throw loadFailed(error);
    }
});
