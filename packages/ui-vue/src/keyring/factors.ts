import type { Component } from 'vue';
import Code from './factors/Code.vue';
import Password from './factors/Password.vue';
import SecurityKey from './factors/SecurityKey.vue';

/**
 * What a factor component uses of the challenge: the part that the
 * Inertia hooks (`@keyringjs/keyring/vue`) and the headless ones
 * (`@keyringjs/keyring/vue-headless`) have in common, so both kinds of app
 * use these components. The fields sit on the form itself, for v-model.
 */
export type Challenge = {
    props: {
        factor: string;
        challenge: Record<string, any>;
        authenticator: Record<string, any>;
    };
    form: Record<string, any> & {
        errors: Partial<Record<string, string>>;
        processing: boolean;
    };
    submit: () => unknown;
    send: () => unknown;
    verifyKey: () => unknown;
};

/** How many digits a numeric code has: Keyring says for emailed ones. */
export function codeLength(challenge: Challenge): number {
    return challenge.props.factor === 'email-code'
        ? Number(challenge.props.challenge.length ?? 8)
        : 6;
}

/**
 * One component per factor, each taking the challenge as its `challenge`
 * prop. Adding a factor on the server? Add a line here.
 */
export const factors: Record<string, Component> = {
    password: Password,
    totp: Code,
    'email-code': Code,
    recovery: Code,
    passkey: SecurityKey,
    'security-key': SecurityKey,
};
