import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vite-plus/test';

const src = import.meta.dirname;

function sources(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory()
            ? sources(join(dir, entry.name))
            : entry.name.endsWith('.tsx') && !entry.name.includes('.test.')
              ? [join(dir, entry.name)]
              : [],
    );
}

/**
 * Forms only ever shown once the page has hydrated: the challenge's factors
 * (once its props have loaded in the browser), and the security page's
 * rename, password and code forms (once a button opens them). In an
 * exported kit they're in src/ too.
 */
const browserOnly =
    /^(keyring\/factors|components\/keyring\/sign-in-methods)\.tsx$/;

/**
 * Pages render on the server, so a form can be sent before React takes it
 * over. A GET would put what was typed, a password included, in the
 * address, so every form posts instead.
 */
test('every form posts', () => {
    const forms = sources(src)
        .filter((file) => !browserOnly.test(file.slice(src.length + 1)))
        .flatMap((file) =>
            [...readFileSync(file, 'utf8').matchAll(/<form\b[^>]*>/g)].map(
                ([tag]) => ({ file: file.slice(src.length + 1), tag }),
            ),
        );

    expect(forms.length).toBeGreaterThan(5);
    expect(forms.filter(({ tag }) => !/method="post"/.test(tag))).toEqual([]);
});
