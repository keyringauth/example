import { defineNuxtRouteMiddleware } from '#imports';
import { hydrating } from '~/lib/hydrating';
import { loadFailed } from '~/lib/load-failed';
import { loadMe, useMe } from '~/lib/me';

/**
 * Every page, on the server and in the browser, starts with /api/me:
 * who's signed in, for the layouts and the guards. Loaded again on every
 * visit, as Inertia shares its props with every page. When it fails, the
 * page is Nuxt's error page (lib/load-failed.ts).
 *
 * Not for a path no page matches (a scanner's /wp-login.php): that's
 * Nuxt's 404, whose error page needs nothing from Laravel, so it costs no
 * read, or session row with the database driver, each time.
 */
export default defineNuxtRouteMiddleware(async (to) => {
    if (hydrating() || to.matched.length === 0) {
        return;
    }

    const me = useMe();

    try {
        me.value = await loadMe();
    } catch (error) {
        throw loadFailed(error);
    }
});
