const origin = 'http://frontend.invalid';

/**
 * A path on this site, or undefined: one that starts with a single "/",
 * without control characters, as the browser reads it. Anyone can send a
 * link with ?redirect=https://elsewhere.example, or "//elsewhere.example",
 * or "/\elsewhere.example", which browsers all read as another site. They
 * do the same with "/<tab>/elsewhere.example", since they drop tabs and
 * newlines from a URL before reading it.
 *
 * A path that starts well can still resolve to one that doesn't:
 * "/.//elsewhere.example" and "/x/..//elsewhere.example" both have the path
 * "//elsewhere.example". So the value is resolved first, and what's
 * returned is that resolved path (its query and fragment kept), checked
 * again.
 */
export function localPath(value: unknown): string | undefined {
    if (
        typeof value !== 'string' ||
        !startsLocal(value) ||
        // eslint-disable-next-line no-control-regex
        /[\u0000-\u001f\u007f]/.test(value)
    ) {
        return undefined;
    }

    let url: URL;

    try {
        url = new URL(value, origin);
    } catch {
        return undefined;
    }

    if (url.origin !== origin) {
        return undefined;
    }

    const path = url.pathname + url.search + url.hash;

    return startsLocal(path) ? path : undefined;
}

/** Starts with one "/", not "//" or "/\". */
function startsLocal(path: string): boolean {
    return /^\/(?![/\\])/.test(path);
}
