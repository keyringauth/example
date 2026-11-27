// @vitest-environment happy-dom
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, test } from 'vite-plus/test';
import { defineComponent, h } from 'vue';
import CodeInput from '@keyringjs/ui-vue/components/CodeInput.vue';
import { Input } from '@keyringjs/ui-vue/input';

/**
 * A field with `autofocus` focuses itself once it's on the page, unless the
 * user is already typing in another one, as on a page the server rendered,
 * typed in before Vue took it over.
 */

afterEach(() => {
    document.body.innerHTML = '';
});

/** A form with a password field, and `field` with autofocus before it. */
function page(field: ReturnType<typeof defineComponent>) {
    return defineComponent({
        setup: () => () =>
            h('form', [
                h(field),
                h('input', { type: 'password', id: 'password' }),
            ]),
    });
}

const email = defineComponent({
    setup: () => () =>
        h(Input, { id: 'email', type: 'email', autofocus: true }),
});

const code = defineComponent({
    setup: () => () => h(CodeInput, { id: 'code', length: 6, autofocus: true }),
});

describe('a field with autofocus', () => {
    test.each([
        ['Input', email, 'email'],
        ['CodeInput', code, 'code'],
    ])('%s focuses itself once it is on the page', (_, field, id) => {
        mount(page(field), { attachTo: document.body });

        expect(document.activeElement?.id).toBe(id);
    });

    test.each([
        ['Input', email, 'email'],
        ['CodeInput', code, 'code'],
    ])(
        '%s leaves the focus where it is while another field is typed in',
        (_, field) => {
            // What was on the page before Vue mounted it: the user tabbed on
            // to the password, and is typing it.
            const typing = document.createElement('input');
            typing.type = 'password';
            document.body.append(typing);
            typing.focus();

            mount(page(field), { attachTo: document.body });

            expect(document.activeElement).toBe(typing);
        },
    );

    test('takes the focus from a button, which nobody types in', () => {
        const button = document.createElement('button');
        document.body.append(button);
        button.focus();

        mount(page(email), { attachTo: document.body });

        expect(document.activeElement?.id).toBe('email');
    });
});
