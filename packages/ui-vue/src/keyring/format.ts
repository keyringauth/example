/**
 * Small helpers for showing what Keyring stores, the same way on every page.
 */

/** A location as Keyring keeps it (keyring.devices.locator). */
export type Place = {
    country?: string;
    region?: string;
    city?: string;
} | null;

const countries = new Intl.DisplayNames(undefined, { type: 'region' });

/**
 * "Tokyo, Japan", or whatever part of it is known. Locators give the
 * country as a two letter code.
 */
export function place(location: Place | undefined): string | null {
    if (!location) {
        return null;
    }

    let country: string | undefined = location.country;

    try {
        country = country ? countries.of(country) : undefined;
    } catch {
        // Not a code the browser knows: show it as it came.
    }

    return [location.city, country].filter(Boolean).join(', ') || null;
}

/** How each factor's key reads in a sentence. */
const factorNames: Record<string, string> = {
    password: 'password',
    passkey: 'passkey',
    'security-key': 'security key',
    totp: 'authenticator app',
    'email-code': 'emailed code',
    recovery: 'recovery code',
};

export function factorName(factor: string): string {
    return factorNames[factor] ?? factor;
}

/** "password and authenticator app" */
export function factorList(factors: string[]): string {
    const names = factors.map(factorName);

    return names.length > 1
        ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
        : (names[0] ?? '');
}

const dateTime = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
});

/** The full date and time, for a title beside a relative one. */
export function fullDate(iso: string): string {
    return dateTime.format(new Date(iso));
}

const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

/** The day alone, as "Dec 4, 2026". */
export function shortDate(iso: string): string {
    return date.format(new Date(iso));
}

const timeAgo = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

/** How long ago, roughly: "5 minutes ago", "yesterday", or "never". */
export function ago(iso: string | null): string {
    if (!iso) {
        return 'never';
    }

    const minutes = Math.round((new Date(iso).getTime() - Date.now()) / 60000);

    if (Math.abs(minutes) < 60) {
        return timeAgo.format(minutes, 'minute');
    }

    if (Math.abs(minutes) < 60 * 24) {
        return timeAgo.format(Math.round(minutes / 60), 'hour');
    }

    return timeAgo.format(Math.round(minutes / 60 / 24), 'day');
}

/**
 * The "was this you?" alerts, by the entry types in
 * keyring.security_log.alerts, which come with the next sign in.
 */
export const alertText: Record<string, string> = {
    second_factor_failed:
        'Someone entered your password but failed the second step',
    device_reported:
        'A device was signed out from a “this wasn’t me” link in an email',
    email_change_reverted: 'A change to your email address was undone',
    clone_suspected: 'One of your security keys looked like a copy',
    remember_me_reused:
        'A “remember me” cookie was used twice, so that session was ended',
};
