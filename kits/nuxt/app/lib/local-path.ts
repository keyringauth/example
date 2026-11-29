/**
 * A path on this site, or undefined: one that starts with a single "/",
 * without control characters. Anyone can send a link with
 * ?redirect=https://elsewhere.example, or "//elsewhere.example", or
 * "/\elsewhere.example", which browsers all read as another site. They do
 * the same with "/<tab>/elsewhere.example", since they drop tabs and
 * newlines from a URL before reading it.
 */
export function localPath(value: unknown): string | undefined {
    return typeof value === 'string' &&
        /^\/(?![/\\])/.test(value) &&
        // eslint-disable-next-line no-control-regex
        !/[\u0000-\u001f\u007f]/.test(value)
        ? value
        : undefined;
}
