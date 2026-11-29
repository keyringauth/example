import type { InertiaLinkProps } from '@keyringjs/ui-react/adapter';

export function toUrl(url: NonNullable<InertiaLinkProps['href']>): string {
    return typeof url === 'string' ? url : url.url;
}

/**
 * `value` as a URL on this page's origin, or undefined: never another
 * site, or a `javascript:` URL. For a full page load to a URL an answer
 * gave, such as an enrollment's `continue`, so that doesn't rest on every
 * caller having checked it. Browser only.
 */
export function sameOriginUrl(
    value: string | null | undefined,
): string | undefined {
    if (!value || typeof window === 'undefined') {
        return undefined;
    }

    try {
        const url = new URL(value, window.location.href);

        return url.origin === window.location.origin ? url.href : undefined;
    } catch {
        return undefined;
    }
}
