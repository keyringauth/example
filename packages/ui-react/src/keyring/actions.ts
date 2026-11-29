import {
    errorMessage,
    isAbort,
    KeyringRequestError,
} from '@keyringjs/keyring/react';
import { router } from '@keyringjs/ui-react/adapter';
import { toast } from 'sonner';

/**
 * Run one of Keyring's JSON calls from the security page.
 *
 * - 423 means the change needs a fresh verification: go to the confirm
 *   page Keyring names, which comes back here afterwards.
 * - Other errors become a toast (validation errors use their first message).
 *   Closing the browser's passkey prompt isn't an error.
 * - On success, Keyring's message is shown (pass `success` to say something
 *   else, or `false` to stay quiet) and the page's data is reloaded so the
 *   lists stay current. Pass `reload: false` while a dialog still needs its
 *   state (a reload remounts the page), and reload when it closes.
 */
export async function run<T>(
    call: () => Promise<T>,
    {
        success,
        reload = true,
    }: { success?: string | false; reload?: boolean } = {},
): Promise<T | null> {
    try {
        const result = await call();
        const message =
            success ?? (result as { message?: string } | null)?.message;

        if (message) {
            toast.success(message);
        }

        if (reload) {
            router.reload();
        }

        return result;
    } catch (error) {
        if (error instanceof KeyringRequestError && error.status === 423) {
            // Laravel's URL for the confirm page, and Keyring's name for it:
            // Inertia goes to the URL, a headless kit to its own page.
            const confirm = {
                url: String(error.data.redirect),
                method: 'get' as const,
                page:
                    typeof error.data.page === 'string'
                        ? error.data.page
                        : undefined,
            };

            router.visit(confirm);

            return null;
        }

        if (error instanceof KeyringRequestError) {
            toast.error(Object.values(error.errors)[0]?.[0] ?? error.message);
        } else if (!isAbort(error)) {
            toast.error(errorMessage(error));
        }

        return null;
    }
}
