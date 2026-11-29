import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vite-plus/test';

const app = import.meta.dirname;

/**
 * Where the .vue files are: app/, and the shared components', which an
 * exported kit has in app/ too.
 */
const roots = [
    app,
    join(app, '../../../packages/ui-vue/src'), // @monorepo-only
];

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
    const forms = roots.flatMap((root) =>
        sources(root)
            .map((file) => file.slice(root.length + 1))
            .filter((file) => !browserOnly.test(file))
            .flatMap((file) =>
                [
                    ...readFileSync(join(root, file), 'utf8').matchAll(
                        /<form\b[^>]*>/g,
                    ),
                ].map(([tag]) => ({ file, tag })),
            ),
    );

    expect(forms.length).toBeGreaterThan(5);
    expect(forms.filter(({ tag }) => !/method="post"/.test(tag))).toEqual([]);
});
