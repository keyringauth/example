import { defineNuxtPlugin } from '#imports';

type Field = HTMLInputElement | HTMLTextAreaElement;

/**
 * Pages render on the server, so a field can be typed in before Vue takes
 * the page over. Hydrating a field that has `v-model` sets it to the
 * model's value, which would wipe what was typed. So what's typed into a
 * page's fields until the app has hydrated is noted (plugins run before it
 * does), and given back once it has, as an input event, which v-model
 * hears as if it were typed then.
 */
export default defineNuxtPlugin({
    name: 'typed-before-hydration',
    enforce: 'pre',
    setup(nuxtApp) {
        const typed = new Map<Field, string>();
        const isText = (field: EventTarget | null): field is Field =>
            field instanceof HTMLTextAreaElement ||
            (field instanceof HTMLInputElement &&
                !['checkbox', 'radio', 'file', 'hidden'].includes(field.type));

        for (const field of document.querySelectorAll(
            '#__nuxt input, #__nuxt textarea',
        )) {
            if (isText(field) && field.value !== field.defaultValue) {
                typed.set(field, field.value);
            }
        }

        const note = (event: Event) => {
            if (isText(event.target)) {
                typed.set(event.target, event.target.value);
            }
        };

        document.addEventListener('input', note, true);

        nuxtApp.hooks.hookOnce('app:suspense:resolve', () => {
            document.removeEventListener('input', note, true);

            for (const [field, value] of typed) {
                if (field.isConnected && field.value !== value) {
                    field.value = value;
                    field.dispatchEvent(new Event('input', { bubbles: true }));
                }
            }

            typed.clear();
        });
    },
});
