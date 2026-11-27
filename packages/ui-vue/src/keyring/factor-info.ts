import {
    Fingerprint,
    KeyRound,
    Mail,
    ShieldCheck,
    Smartphone,
} from 'lucide-vue-next';
import type { Component } from 'vue';

type Info = { label: string; icon: Component; note?: string };

/** How each factor's sign-in methods are listed on Settings → Security. */
export const factorInfo: Record<string, Info> = {
    passkey: { label: 'Passkey', icon: Fingerprint },
    'security-key': { label: 'Security key', icon: KeyRound },
    totp: { label: 'Authenticator app', icon: Smartphone },
    // Whoever reads the inbox can reset the password too, so an emailed
    // code is an extra step at sign in and never a second factor.
    'email-code': {
        label: 'Email code',
        icon: Mail,
        note: 'An extra step, not a second factor',
    },
    recovery: { label: 'Recovery codes', icon: ShieldCheck },
};

export function infoFor(factor: string): Info {
    return factorInfo[factor] ?? { label: factor, icon: KeyRound };
}
