import { describe, expect, test } from 'vite-plus/test';
import { createSSRApp, defineComponent, h, type Component } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { provideAdapter, type Adapter } from '@keyringjs/ui-vue/adapter';
import { Badge } from '@keyringjs/ui-vue/badge';
import { Button } from '@keyringjs/ui-vue/button';
import InputError from '@keyringjs/ui-vue/components/InputError.vue';
import {
    InsetCard,
    InsetCardBody,
    InsetCardTitle,
} from '@keyringjs/ui-vue/inset-card';
import AuthLayout from '@keyringjs/ui-vue/layouts/AuthLayout.vue';
import { cn } from '@keyringjs/ui-vue/utils';

/**
 * cn() by another name, so the formatter leaves the order of the classes
 * below as ui-react has them: which of two clashing classes cn() keeps
 * depends on it.
 */
const merge = cn;

/**
 * The shared components render what packages/ui-react's do, class for
 * class, since both kinds of kit compare against the same screenshots. The
 * expected classes are ui-react's, copied from its files and put through
 * the same cn().
 */

const adapter: Adapter = {
    Link: defineComponent({
        props: { href: { type: [String, Object], required: true } },
        setup(props, { slots }) {
            return () =>
                h(
                    'a',
                    {
                        href:
                            typeof props.href === 'string'
                                ? props.href
                                : (props.href as { url: string }).url,
                    },
                    slots.default?.(),
                );
        },
    }),
    Form: defineComponent({
        setup(_, { slots }) {
            return () => h('form', { method: 'post' }, slots.default?.({}));
        },
    }),
    usePage: () => ({
        url: '/login',
        props: { name: 'My App', auth: { user: null }, sidebarOpen: true },
    }),
    router: {
        visit: () => {},
        reload: () => {},
        delete: () => {},
        flushAll: () => {},
    },
};

async function render(component: Component, props = {}, slot = 'Text') {
    const app = createSSRApp({
        render: () => h(component, props, { default: () => slot }),
    });

    provideAdapter(app, adapter);

    return renderToString(app);
}

function classOf(html: string, tag: string): string {
    const match = html.match(new RegExp(`<${tag}\\b[^>]*class="([^"]*)"`));

    return (match?.[1] ?? '')
        .replaceAll('&amp;', '&')
        .replaceAll('&gt;', '>')
        .replaceAll('&#39;', "'");
}

const button = merge(
    "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium tracking-[-0.01em] select-none outline-none transition-[background-color,color,box-shadow,transform] duration-150 ease-out-quint active:scale-[0.97] data-[state=open]:active:scale-100 motion-reduce:transition-none motion-reduce:active:scale-100 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-55 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-invalid:outline-destructive",
    'bg-raised text-foreground shadow-raised hover:bg-accent dark:hover:bg-deep-gray-700',
    'h-8 px-3 has-[>svg]:px-2.5',
    'w-full',
);

const badge = merge(
    'inline-flex items-center justify-center rounded-full px-2 py-0.5 text-xs font-medium w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1 [&>svg]:pointer-events-none inset-ring focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring transition-[color,box-shadow] overflow-hidden',
    'bg-emerald-50 text-emerald-700 inset-ring-emerald-600/20 dark:bg-emerald-400/10 dark:text-emerald-300 dark:inset-ring-emerald-400/20',
);

describe("the shared components render ui-react's markup", () => {
    test('Button', async () => {
        const html = await render(Button, {
            variant: 'outline',
            size: 'sm',
            class: 'w-full',
        });

        expect(html).toMatch(/^<button data-slot="button"/);
        expect(classOf(html, 'button')).toBe(button);
    });

    test('Badge', async () => {
        const html = await render(Badge, { variant: 'success' });

        expect(html).toMatch(/^<span data-slot="badge"/);
        expect(classOf(html, 'span')).toBe(badge);
    });

    test('InsetCard', async () => {
        expect(
            classOf(await render(InsetCard, { wash: true }), 'section'),
        ).toBe(
            merge(
                'bg-tint shadow-card flex flex-col gap-1 rounded-xl p-1',
                'bg-wash',
            ),
        );
        expect(await render(InsetCardTitle, { as: 'h3' })).toBe(
            '<h3 data-slot="inset-card-title" class="text-sm font-medium text-foreground"><!--[-->Text<!--]--></h3>',
        );
        expect(classOf(await render(InsetCardBody), 'div')).toBe(
            'bg-card shadow-inset rounded-lg',
        );
    });

    test('InputError', async () => {
        expect(await render(InputError, { message: 'Wrong.' })).toBe(
            '<p class="text-sm text-red-600 dark:text-red-400">Wrong.</p>',
        );
        expect(await render(InputError, {})).toBe('<!---->');
    });

    test('AuthLayout', async () => {
        const html = await render(AuthLayout, {
            title: 'Log in to your account',
            description: 'Enter your email and password below to log in',
        });

        expect(classOf(html, 'div')).toBe(
            'flex min-h-svh flex-col items-center justify-center bg-auth-backdrop px-4 py-10 sm:px-6',
        );
        expect(classOf(html, 'main')).toBe(
            'rounded-2xl bg-card p-6 text-card-foreground shadow-dialog sm:p-8',
        );
        expect(html).toContain('href="/"');
        expect(html).toContain('My App');
        expect(html).toContain(
            '<h1 class="text-xl font-medium tracking-tight">Log in to your account</h1>',
        );
        expect(html).toContain(
            '<p class="text-sm text-balance text-muted-foreground">Enter your email and password below to log in</p>',
        );
    });
});
