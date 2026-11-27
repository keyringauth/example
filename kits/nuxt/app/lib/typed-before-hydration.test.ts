// @vitest-environment happy-dom
/**
 * The plugin in app/plugins/typed-before-hydration.client.ts, tested here,
 * since Nuxt takes every file in app/plugins for a plugin.
 */
import { afterEach, beforeEach, describe, expect, test } from 'vite-plus/test';

const { default: plugin } =
    await import('~/plugins/typed-before-hydration.client');

/** The plugin's setup, as Nuxt runs it before the app hydrates. */
function start(app: ReturnType<typeof nuxtApp>): void {
    void plugin.setup?.(app as never);
}

/** What Nuxt hands the plugin: its hooks, of which it uses one. */
function nuxtApp() {
    const hooks = new Map<string, () => void>();

    return {
        hooks: {
            hookOnce: (name: string, hook: () => void) => hooks.set(name, hook),
        },
        /** The app has hydrated. */
        hydrated: () => hooks.get('app:suspense:resolve')?.(),
    };
}

/** The page as the server rendered it. */
function serverRendered(): Record<string, HTMLInputElement> {
    document.body.innerHTML = `
        <div id="__nuxt">
            <form method="post">
                <input id="email" type="email" value="">
                <input id="password" type="password" value="">
                <input id="remember" type="checkbox">
            </form>
        </div>`;

    return Object.fromEntries(
        [...document.querySelectorAll('input')].map((input) => [
            input.id,
            input,
        ]),
    );
}

/** Typing into a field, as the browser reports it. */
function type(field: HTMLInputElement, value: string): void {
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
}

/** Hydrating a field with v-model sets it to the model's value. */
function hydrate(...fields: HTMLInputElement[]): void {
    for (const field of fields) {
        field.value = '';
    }
}

let heard: Array<{ id: string; value: string }>;
const listen = (event: Event) => {
    const field = event.target as HTMLInputElement;

    heard.push({ id: field.id, value: field.value });
};

beforeEach(() => {
    heard = [];
});

afterEach(() => {
    document.removeEventListener('input', listen);
    document.body.innerHTML = '';
});

describe('what was typed before the app hydrated', () => {
    test('goes back into each field it was typed in, as an input event', () => {
        const fields = serverRendered();
        const app = nuxtApp();

        // Typed before the plugin ran, and after.
        fields.email.value = 'taylor@example.com';
        start(app);
        type(fields.password, 'secret');

        hydrate(fields.email, fields.password);
        document.addEventListener('input', listen);
        app.hydrated();

        expect(fields.email.value).toBe('taylor@example.com');
        expect(fields.password.value).toBe('secret');
        // v-model hears it as typed.
        expect(heard).toEqual([
            { id: 'email', value: 'taylor@example.com' },
            { id: 'password', value: 'secret' },
        ]);
    });

    test('only ever goes back to its own field', () => {
        const fields = serverRendered();
        const app = nuxtApp();

        start(app);
        type(fields.password, 'secret');

        // Hydration swapped the password field for a new one: the value
        // stays with the old one, and never lands in any other.
        const replacement = fields.password.cloneNode() as HTMLInputElement;
        fields.password.replaceWith(replacement);
        hydrate(fields.email, replacement);
        app.hydrated();

        expect(replacement.value).toBe('');
        expect(fields.email.value).toBe('');
    });

    test('leaves a field the app has since filled in alone', () => {
        const fields = serverRendered();
        const app = nuxtApp();

        start(app);
        type(fields.email, 'taylor@example.com');
        document.addEventListener('input', listen);
        app.hydrated();

        // Its value is still what was typed: nothing to give back.
        expect(fields.email.value).toBe('taylor@example.com');
        expect(heard).toEqual([]);
    });

    test("isn't noted once the app has hydrated", () => {
        const fields = serverRendered();
        const app = nuxtApp();

        start(app);
        app.hydrated();
        type(fields.email, 'typed@later.example');
        hydrate(fields.email);
        app.hydrated();

        expect(fields.email.value).toBe('');
    });

    test('ignores checkboxes, which hydrate with their own state', () => {
        const fields = serverRendered();
        const app = nuxtApp();

        start(app);
        fields.remember.checked = true;
        fields.remember.dispatchEvent(new Event('input', { bubbles: true }));
        document.addEventListener('input', listen);
        app.hydrated();

        expect(heard).toEqual([]);
    });
});
