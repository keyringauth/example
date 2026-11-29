import {
    getCredential,
    json,
    KeyringRequestError,
    routes,
} from '@keyringjs/keyring/react';

/**
 * Changes to sign-in methods Keyring may hold back for a while: adding a
 * first second factor takes the password, and while the account's
 * sign-in methods are frozen (after a new one, or a recent removal), the
 * ones it has had a while can't be removed, renamed or replaced, unless
 * the request proves an established key ("Frozen Sign-In Methods" in
 * Keyring's docs).
 *
 * The requests are made here with Keyring's json() and routes rather than
 * its removeAuthenticator(), renameAuthenticator() and proveWithKey(), so
 * the proof goes with them whichever @keyringjs/keyring an app has: older
 * ones don't take it.
 */

/** The freeze on the page's props: why, until when, and what to say. */
export type Freeze = {
    reason: string;
    /** ISO 8601. */
    until: string;
    message: string;
};

/** A change Keyring refused while frozen, and what could make it now. */
export type Refused = Freeze & {
    /** The factors that can prove this change, such as `passkey` or `totp`. */
    skip: string[];
};

/** What a change sends as `proof`: a key's answer, or an app's code. */
export type Proof = {
    factor: string;
    credential?: Record<string, any>;
    code?: string;
};

/** The change a proof is for, as Keyring's proof-options route takes it. */
export type ProvableChange =
    | { action: 'remove' | 'replace'; target: string }
    | { action: 'rename'; target: string; name: string };

/**
 * A refused change, for the dialog that explains it: what was refused,
 * and how to make it again with a proof, which throws what Keyring says
 * to that and otherwise does what the change does when it goes through.
 */
export type FrozenChange = {
    refused: Refused;
    change: ProvableChange;
    retry: (proof: Proof) => Promise<void>;
};

/** The factors that prove a change with the browser's key prompt. */
export const keyFactors = ['passkey', 'security-key'];

/** The first message Keyring gave for a field, or null. */
export function fieldError(error: unknown, field: string): string | null {
    return error instanceof KeyringRequestError
        ? (error.errors[field]?.[0] ?? null)
        : null;
}

/**
 * The freeze a request was refused for, with Keyring's message, or null
 * when it was refused for anything else.
 */
export function frozenFrom(error: unknown): Refused | null {
    if (!(error instanceof KeyringRequestError) || error.status !== 422) {
        return null;
    }

    const frozen = (error.data as { frozen?: unknown } | undefined)?.frozen;

    if (
        typeof frozen !== 'object' ||
        frozen === null ||
        !('until' in frozen) ||
        typeof frozen.until !== 'string'
    ) {
        return null;
    }

    const { reason, skip } = frozen as { reason?: unknown; skip?: unknown };

    return {
        reason: String(reason),
        until: frozen.until,
        skip: Array.isArray(skip)
            ? skip.filter((factor) => typeof factor === 'string')
            : [],
        message: fieldError(error, 'authenticator') ?? error.message,
    };
}

/**
 * DELETE /user/authenticators/{id}. The password is for the last second
 * factor, `signOutOthers` ends the other sessions too, and `proof` makes
 * the change while frozen.
 */
export function removeMethod(
    id: string,
    {
        password,
        signOutOthers,
        proof,
    }: { password?: string; signOutOthers?: boolean; proof?: Proof } = {},
): Promise<{ message?: string }> {
    const body = {
        ...(password !== undefined && { password }),
        ...(signOutOthers !== undefined && { sign_out_others: signOutOthers }),
        ...(proof !== undefined && { proof }),
    };

    return json(
        'DELETE',
        routes.authenticator(id),
        Object.keys(body).length === 0 ? undefined : body,
    );
}

/** PATCH /user/authenticators/{id} with a new name, and a proof while frozen. */
export function renameMethod(
    id: string,
    name: string,
    proof?: Proof,
): Promise<{ message?: string }> {
    return json('PATCH', routes.authenticator(id), {
        name,
        ...(proof !== undefined && { proof }),
    });
}

/**
 * Prove one change with an established passkey or security key: a
 * challenge issued for that change alone, answered in the browser.
 */
export async function proveWithKey(
    factor: string,
    change: ProvableChange,
): Promise<Proof> {
    const { options } = await json<{ options: Record<string, any> }>(
        'POST',
        `${routes.enroll(factor)}/proof-options`,
        change,
    );

    return { factor, credential: await getCredential(options) };
}
