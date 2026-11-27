/**
 * What the app imports from Nuxt (`#imports`, `#components`), for the unit
 * tests, which run without Nuxt: state per test, a request to read cookies
 * from, and middleware as plain functions. A test sets whether it runs as
 * the server with renderAsServer() (vite.config.ts turns
 * `import.meta.server` into that), and whether it's `nuxt dev` or a
 * production build with buildForDev() (`import.meta.dev`).
 */
import type { H3Event } from 'h3';
import { defineComponent, h, ref, type Ref } from 'vue';

export { useRoute, useRouter } from 'vue-router';

const states = new Map<string, Ref<unknown>>();
let event: H3Event | undefined;

export function renderAsServer(server: boolean, request?: H3Event): void {
    (globalThis as { __NUXT_TEST_SERVER__?: boolean }).__NUXT_TEST_SERVER__ =
        server;
    event = request;
}

/** Whether `import.meta.dev` is true: `nuxt dev` (the default) or a build. */
export function buildForDev(dev: boolean): void {
    (globalThis as { __NUXT_TEST_DEV__?: boolean }).__NUXT_TEST_DEV__ = dev;
}

export function resetState(): void {
    states.clear();
}

export function useState<T>(key: string, init?: () => T): Ref<T> {
    if (!states.has(key)) {
        states.set(key, ref(init?.()) as Ref<unknown>);
    }

    return states.get(key) as Ref<T>;
}

export function useRequestEvent(): H3Event | undefined {
    return event;
}

export const nuxtApp = {
    isHydrating: false,
    payload: { serverRendered: false },
};

export function useNuxtApp() {
    return nuxtApp;
}

export function defineNuxtRouteMiddleware<T>(middleware: T): T {
    return middleware;
}

export function defineNuxtPlugin<T>(plugin: T): T {
    return plugin;
}

export function definePageMeta(): void {}

export function useHead(): void {}

/** Where a middleware sent the user: what navigateTo() was given. */
export function navigateTo(to: string, options?: { external?: boolean }) {
    return { navigateTo: to, external: options?.external ?? false };
}

export function createError(input: {
    statusCode: number;
    statusMessage?: string;
    message?: string;
    fatal?: boolean;
    unhandled?: boolean;
    cause?: unknown;
}) {
    return Object.assign(
        new Error(input.statusMessage ?? input.message ?? ''),
        input,
    );
}

export const NuxtLink = defineComponent({
    props: { to: { type: String, required: true } },
    setup(props, { slots }) {
        return () => h('a', { href: props.to }, slots.default?.());
    },
});
