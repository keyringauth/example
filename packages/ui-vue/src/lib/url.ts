import type { InertiaLinkProps } from '@keyringjs/ui-vue/adapter';

export function toUrl(url: NonNullable<InertiaLinkProps['href']>): string {
    return typeof url === 'string' ? url : url.url;
}
