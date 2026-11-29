import {
    confirmEnrollment as confirm,
    enroll as enrollWith,
} from '@keyringjs/keyring/react-headless';
import { localPath } from '@/lib/local-path';
import { takeIntended } from './notices';

/**
 * Keyring's browser helpers, as the shared settings components use them.
 * They import `@keyringjs/keyring/react` as the Inertia app does, which
 * here is this module (vite.config.ts and tsconfig.json): the headless
 * entry, which has the same helpers, with one addition.
 *
 * Keyring only gives `continue`, the page a user it held was going to, to
 * a page it served. This frontend keeps that page itself when it follows a
 * hold (keyring/navigate.ts), so adding a second factor gives it back as
 * `continue`, and the shared components carry on to it once the recovery
 * codes are saved, as the Inertia app's do. Only to a user Keyring held
 * for a second factor, and only the page it kept for them.
 */
export * from '@keyringjs/keyring/react-headless';

/** What adding these lets a held user carry on with: a second factor. */
const secondFactors = ['passkey', 'security-key', 'totp'];

function withContinue<T extends Record<string, any>>(
    factor: string,
    result: T,
): T {
    if (
        result.continue ||
        !result.authenticator ||
        !secondFactors.includes(factor)
    ) {
        return result;
    }

    const back = localPath(takeIntended('enroll-first'));

    return back ? { ...result, continue: back } : result;
}

export async function enroll(
    ...args: Parameters<typeof enrollWith>
): ReturnType<typeof enrollWith> {
    return withContinue(args[0], await enrollWith(...args));
}

export async function confirmEnrollment(
    ...args: Parameters<typeof confirm>
): ReturnType<typeof confirm> {
    return withContinue(args[0], await confirm(...args));
}
