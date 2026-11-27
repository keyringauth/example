/**
 * The cookies Laravel sets while one page is being rendered, so each read
 * from Laravel for that page sends what the reads before it were given,
 * as the browser would have. A page makes two or more reads (/api/me, then
 * the page's own), each with the browser's cookies. When the first one
 * resumes a session with "remember me", Keyring replaces that cookie and
 * the session's, and the next read, sent with the browser's originals,
 * would replay a used "remember me" cookie: within Keyring's
 * `sessions.remember_grace` it joins the session, after it (or with a grace
 * of 0) it ends the session, as a stolen cookie would. And a visitor
 * without a session would get a new one from each read.
 */
export class CookieJar {
    /** By name: the value Laravel set, or null when it cleared it. */
    private readonly set = new Map<string, string | null>();

    /** Note what Laravel's Set-Cookie headers set and cleared. */
    take(setCookies: readonly string[], now: number = Date.now()): void {
        for (const header of setCookies) {
            const [pair, ...attributes] = header.split(';');
            const equals = pair.indexOf('=');
            const name = pair.slice(0, Math.max(equals, 0)).trim();

            if (name === '') {
                continue;
            }

            this.set.set(
                name,
                expired(attributes, now) ? null : pair.slice(equals + 1).trim(),
            );
        }
    }

    /**
     * The Cookie header for the next read: the browser's, with what
     * Laravel has set since in place of the browser's own, and without
     * what it has cleared. Null for no cookies at all.
     */
    header(browser: string | null): string | null {
        if (this.set.size === 0) {
            return browser;
        }

        const pairs = (browser ?? '')
            .split(';')
            .map((pair) => pair.trim())
            .filter(
                (pair) =>
                    pair !== '' && !this.set.has(pair.split('=')[0].trim()),
            );

        for (const [name, value] of this.set) {
            if (value !== null) {
                pairs.push(`${name}=${value}`);
            }
        }

        return pairs.length > 0 ? pairs.join('; ') : null;
    }
}

/**
 * Whether a Set-Cookie's attributes clear the cookie: a Max-Age of zero or
 * less, which counts over Expires (RFC 6265), or an Expires that's past.
 */
function expired(attributes: string[], now: number): boolean {
    let expires: string | undefined;

    for (const attribute of attributes) {
        const equals = attribute.indexOf('=');
        const key = attribute.slice(0, equals === -1 ? undefined : equals);
        const value = equals === -1 ? '' : attribute.slice(equals + 1).trim();

        switch (key.trim().toLowerCase()) {
            case 'max-age':
                return Number(value) <= 0;
            case 'expires':
                expires = value;
                break;
        }
    }

    return expires !== undefined && Date.parse(expires) <= now;
}
