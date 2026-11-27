import { createError } from '#imports';
import { LaravelError } from '~/keyring/navigate';

/**
 * What a route's middleware throws when a page can't load: Nuxt's error
 * page (app/error.vue), with Laravel's status and message when Laravel
 * answered. Always `fatal`: in the browser, Nuxt only shows its error page
 * for a fatal error, and otherwise just cancels the navigation, leaving
 * the user on the page they were on with nothing to say why. On the server
 * it's the error page either way.
 *
 * Anything that isn't Laravel's answer (no answer at all, a bug) is a 500,
 * marked `unhandled`, as Nuxt marks an error it didn't expect.
 */
export function loadFailed(error: unknown) {
    if (error instanceof LaravelError) {
        return createError({
            statusCode: error.status ?? 502,
            statusMessage: error.message,
            fatal: true,
        });
    }

    return createError({
        statusCode: 500,
        message: error instanceof Error ? error.message : String(error),
        cause: error,
        fatal: true,
        unhandled: true,
    });
}
