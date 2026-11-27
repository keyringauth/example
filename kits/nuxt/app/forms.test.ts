import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vite-plus/test';

const app = import.meta.dirname;

function sources(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory()
            ? sources(join(dir, entry.name))
            : entry.name.endsWith('.vue')
              ? [join(dir, entry.name)]
              : [],
    );
}

/**
 * Forms only ever shown once the page has hydrated: the challenge's factors
 * (once its props have loaded in the browser), and the security page's
 * rename, password and code forms (once a button opens them). In an
 * exported kit they're in app/ too.
 */
const browserOnly =
    /^(keyring\/factors\/[^/]+|components\/keyring\/(SignInMethods|AuthenticatorItem|ConfirmCodeDialog))\.vue$/;

/**
 * Pages render on the server, so a form can be sent before Vue takes it
 * over. A GET would put what was typed, a password included, in the
 * address, so every form posts instead.
 */
test('every form posts', () => {
    const forms = sources(app)
        .filter((file) => !browserOnly.test(file.slice(app.length + 1)))
        .flatMap((file) =>
            [...readFileSync(file, 'utf8').matchAll(/<form\b[^>]*>/g)].map(
                ([tag]) => ({ file: file.slice(app.length + 1), tag }),
            ),
        );

    expect(forms.length).toBeGreaterThan(5);
    expect(forms.filter(({ tag }) => !/method="post"/.test(tag))).toEqual([]);
});
