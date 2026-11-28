import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import {
    applyEnv,
    checkRelativePath,
    ExportError,
    exportKit,
    lockFrontend,
    mergePatch,
    rewriteImports,
    stripMonorepoOnly,
    unreleasableLockEntries,
    workspaceLock,
} from './export-kit.mjs';

void describe('mergePatch', () => {
    void test('sets, replaces and removes keys, keeping their order', () => {
        const result = mergePatch(
            { name: 'a', require: { php: '^8.5', 'laravel/octane': '^2' } },
            { name: 'b', require: { 'laravel/octane': null }, extra: { x: 1 } },
        );

        assert.deepEqual(result, {
            name: 'b',
            require: { php: '^8.5' },
            extra: { x: 1 },
        });
        assert.deepEqual(Object.keys(result), ['name', 'require', 'extra']);
    });

    void test('replaces arrays whole', () => {
        assert.deepEqual(mergePatch({ a: [1, 2] }, { a: [3] }), { a: [3] });
    });
});

void describe('stripMonorepoOnly', () => {
    void test('drops tagged lines and blocks', () => {
        const text = [
            'keep 1',
            'drop // @monorepo-only',
            '<!-- @monorepo-only:start -->',
            'drop in block',
            '<!-- @monorepo-only:end -->',
            'keep 2',
        ].join('\n');

        assert.equal(stripMonorepoOnly(text), 'keep 1\nkeep 2');
    });

    void test('leaves one blank line where a block was', () => {
        const text = [
            'a',
            '',
            '<!-- @monorepo-only:start -->',
            'x',
            '<!-- @monorepo-only:end -->',
            '',
            'b',
        ].join('\n');

        assert.equal(stripMonorepoOnly(text), 'a\n\nb');
    });

    void test('refuses an end without a start, and a nested block', () => {
        assert.throws(
            () => stripMonorepoOnly('x\n// @monorepo-only:end'),
            /ends without a start/,
        );
        assert.throws(
            () =>
                stripMonorepoOnly(
                    '# @monorepo-only:start\n# @monorepo-only:start\n# @monorepo-only:end',
                ),
            /nested/,
        );
    });

    void test('only takes the marker as its own word in a comment', () => {
        const text = [
            'mentions @monorepo-only outside a comment',
            '// @monorepo-only:started is not a start',
            '// @monorepo-onlyish is not the marker',
            '/* @monorepo-only */ dropped, trailing text and all',
            ' * @monorepo-only:start',
            'in a block comment',
            ' * @monorepo-only:end',
            'kept',
        ].join('\n');

        assert.equal(
            stripMonorepoOnly(text),
            [
                'mentions @monorepo-only outside a comment',
                '// @monorepo-only:started is not a start',
                '// @monorepo-onlyish is not the marker',
                'kept',
            ].join('\n'),
        );
    });

    void test('leaves untagged text alone', () => {
        assert.equal(stripMonorepoOnly('a\nb\n'), 'a\nb\n');
    });

    void test('refuses an unclosed block', () => {
        assert.throws(
            () => stripMonorepoOnly('<!-- @monorepo-only:start -->\nx', 'X.md'),
            /X\.md: unclosed/,
        );
    });
});

void describe('applyEnv', () => {
    void test('sets, comments out and appends keys', () => {
        const env = [
            'APP_URL=http://localhost:8000',
            'DB_CONNECTION=pgsql',
            'DB_HOST=127.0.0.1',
            '# CACHE_STORE=redis',
            '',
        ].join('\n');

        const result = applyEnv(env, {
            APP_URL: 'http://localhost',
            DB_CONNECTION: 'sqlite',
            DB_HOST: { value: '127.0.0.1', commented: true },
            CACHE_STORE: 'database',
            FRONTEND_URL: 'http://localhost:3000',
        });

        assert.equal(
            result,
            [
                'APP_URL=http://localhost',
                'DB_CONNECTION=sqlite',
                '# DB_HOST=127.0.0.1',
                'CACHE_STORE=database',
                'FRONTEND_URL=http://localhost:3000',
                '',
            ].join('\n'),
        );
    });

    void test('only matches the whole key', () => {
        assert.equal(
            applyEnv('REDIS_HOST=1\nDB_HOST=2\n', { DB_HOST: '3' }),
            'REDIS_HOST=1\nDB_HOST=3\n',
        );
    });
});

void describe('rewriteImports', () => {
    const rules = {
        '@keyringjs/theme': './theme.css',
        '@keyringjs/ui-react/utils': '@/lib/utils',
        '@keyringjs/ui-react/hooks/': '@/hooks/',
        '@keyringjs/ui-react/': '@/components/ui/',
    };

    void test('rewrites exact and prefix rules, the longest first', () => {
        const source = [
            "import { cn } from '@keyringjs/ui-react/utils';",
            'import { useIsMobile } from "@keyringjs/ui-react/hooks/use-mobile";',
            "import { Button } from '@keyringjs/ui-react/button';",
            "@import '@keyringjs/theme';",
        ].join('\n');

        assert.equal(
            rewriteImports(source, rules),
            [
                "import { cn } from '@/lib/utils';",
                'import { useIsMobile } from "@/hooks/use-mobile";',
                "import { Button } from '@/components/ui/button';",
                "@import './theme.css';",
            ].join('\n'),
        );
    });

    void test('rewrites dynamic imports, re-exports and template literals', () => {
        const source = [
            "const sheet = await import('@keyringjs/ui-react/sheet');",
            "export { cn } from '@keyringjs/ui-react/utils';",
            'const lazy = (name) => import(`@keyringjs/ui-react/${name}`);',
        ].join('\n');

        assert.equal(
            rewriteImports(source, rules),
            [
                "const sheet = await import('@/components/ui/sheet');",
                "export { cn } from '@/lib/utils';",
                'const lazy = (name) => import(`@/components/ui/${name}`);',
            ].join('\n'),
        );
    });

    void test('leaves other specifiers alone', () => {
        const source =
            "import x from '@keyringjs/keyring';\nimport y from '@keyringjs/theme/fonts.css';";

        assert.equal(rewriteImports(source, rules), source);
    });
});

void describe('workspaceLock', () => {
    void test("takes a workspace's packages, over what's hoisted, without links", () => {
        const lock = workspaceLock(
            {
                name: 'monorepo',
                lockfileVersion: 3,
                requires: true,
                packages: {
                    '': { workspaces: ['packages/*', 'kits/*'] },
                    'kits/app': { dependencies: { react: '^19.0.0' } },
                    'kits/app/node_modules/keyring': { version: '0.2.0' },
                    'packages/ui/node_modules/clsx': { version: '2.0.0' },
                    'node_modules/keyring': { version: '0.1.1' },
                    'node_modules/react': { version: '19.2.0' },
                    'node_modules/react/node_modules/x': { version: '1.0.0' },
                    'node_modules/@fixture/ui': {
                        resolved: 'packages/ui',
                        link: true,
                    },
                    'node_modules/app': { resolved: 'kits/app', link: true },
                },
            },
            ['kits/app', 'packages/ui'],
        );

        assert.deepEqual(lock, {
            name: 'monorepo',
            lockfileVersion: 3,
            requires: true,
            packages: {
                '': {},
                'node_modules/keyring': { version: '0.2.0' },
                'node_modules/react': { version: '19.2.0' },
                'node_modules/react/node_modules/x': { version: '1.0.0' },
                'node_modules/clsx': { version: '2.0.0' },
            },
        });
    });
});

void describe('checkRelativePath', () => {
    void test('takes a relative path, a directory included', () => {
        assert.equal(checkRelativePath('frontend/', 'to'), 'frontend/');
        assert.equal(
            checkRelativePath('resources/js/app.ts', 'to'),
            'resources/js/app.ts',
        );
        assert.equal(
            checkRelativePath('.github-like/x', 'to'),
            '.github-like/x',
        );
    });

    void test('refuses absolute paths, .. and .git', () => {
        for (const [value, message] of [
            ['/etc/passwd', /has to be relative/],
            ['\\\\server\\share', /has to be relative/],
            ['C:\\Windows', /has to be relative/],
            ['c:/x', /has to be relative/],
            ['../outside', /can't have a \.\./],
            ['frontend/../../outside', /can't have a \.\./],
            ['frontend\\..\\..\\outside', /can't have a \.\./],
            ['.git/hooks/pre-commit', /can't be in \.git/],
            ['.git/', /can't be in \.git/],
            ['frontend/.GIT/config', /can't be in \.git/],
            ['', /has to be a path/],
            [undefined, /has to be a path/],
        ]) {
            assert.throws(
                () => checkRelativePath(value, 'copy[0].to'),
                (error) =>
                    error instanceof ExportError &&
                    error.message.startsWith('copy[0].to') &&
                    message.test(error.message),
                String(value),
            );
        }
    });
});

void describe('unreleasableLockEntries', () => {
    const integrity =
        'sha512-eYm0QWBtUrBWZWG0d386OGAw16Z995PiOVo2B7bjWSbHedGl5e0ZWaq65kOGgUSNesEIDkB9ISbTg/JK9dhCZA==';

    void test('takes packages from a registry with their integrity', () => {
        assert.deepEqual(
            unreleasableLockEntries({
                packages: {
                    '': { name: 'app' },
                    'node_modules/clsx': {
                        version: '2.1.1',
                        resolved:
                            'https://registry.npmjs.org/clsx/-/clsx-2.1.1.tgz',
                        integrity,
                    },
                    'node_modules/x/node_modules/bundled': {
                        version: '1.0.0',
                        inBundle: true,
                    },
                },
            }),
            [],
        );
    });

    void test('refuses a registry package without its integrity, a link, a file: package and a git one', () => {
        const problems = unreleasableLockEntries({
            packages: {
                '': { name: 'app' },
                'node_modules/@keyringjs/keyring': {
                    version: '0.2.0',
                    resolved:
                        'https://registry.npmjs.org/@keyringjs/keyring/-/keyring-0.2.0.tgz',
                },
                'node_modules/@keyringjs/linked': {
                    resolved: '../keyring/js',
                    link: true,
                },
                'node_modules/local': {
                    version: '1.0.0',
                    resolved: 'file:../local-1.0.0.tgz',
                    integrity,
                },
                'node_modules/elsewhere': {
                    version: '1.0.0',
                    resolved: '../elsewhere',
                },
                'node_modules/nowhere': { version: '1.0.0' },
                'node_modules/from-git': {
                    version: '1.0.0',
                    resolved:
                        'git+ssh://git@github.com/example/from-git.git#0123456789abcdef0123456789abcdef01234567',
                },
                'node_modules/from-git-protocol': {
                    version: '1.0.0',
                    resolved: 'git://github.com/example/old.git#abc',
                },
            },
            dependencies: {
                'v1-git': {
                    version: 'git+https://github.com/example/v1.git#abc',
                },
            },
        });

        assert.deepEqual(problems, [
            'node_modules/@keyringjs/keyring (no integrity for https://registry.npmjs.org/@keyringjs/keyring/-/keyring-0.2.0.tgz)',
            'node_modules/@keyringjs/linked (a link to ../keyring/js)',
            'node_modules/local (a local file: package)',
            'node_modules/elsewhere (resolved to a local path, ../elsewhere)',
            'node_modules/nowhere (not resolved from anywhere)',
            'node_modules/from-git (a git dependency, git+ssh://git@github.com/example/from-git.git#0123456789abcdef0123456789abcdef01234567)',
            'node_modules/from-git-protocol (a git dependency, git://github.com/example/old.git#abc)',
            'v1-git (a git dependency, git+https://github.com/example/v1.git#abc)',
        ]);
    });
});

void describe('lockFrontend', () => {
    void test('gives a frontend the lock of its workspace, trimmed to what it uses, offline', () => {
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'export-lock-test-'));
        const root = path.join(tmp, 'repo');
        const frontendDir = path.join(tmp, 'out', 'frontend');
        const clsx = {
            version: '2.1.1',
            resolved: 'https://registry.npmjs.org/clsx/-/clsx-2.1.1.tgz',
            integrity:
                'sha512-eYm0QWBtUrBWZWG0d386OGAw16Z995PiOVo2B7bjWSbHedGl5e0ZWaq65kOGgUSNesEIDkB9ISbTg/JK9dhCZA==',
            license: 'MIT',
            engines: { node: '>=6' },
        };
        const env = {
            offline: process.env.npm_config_offline,
            cache: process.env.npm_config_cache,
        };

        fs.mkdirSync(root, { recursive: true });
        fs.mkdirSync(frontendDir, { recursive: true });
        fs.writeFileSync(
            path.join(root, 'package-lock.json'),
            JSON.stringify({
                name: 'monorepo',
                lockfileVersion: 3,
                requires: true,
                packages: {
                    '': { workspaces: ['kits/*'] },
                    'kits/app': { dependencies: { clsx: '^2.1.1' } },
                    // The workspace's own version wins over the hoisted one.
                    'kits/app/node_modules/clsx': clsx,
                    'node_modules/clsx': { ...clsx, version: '1.0.0' },
                    // Only the monorepo's root uses this one.
                    'node_modules/left-pad': {
                        version: '1.3.0',
                        resolved:
                            'https://registry.npmjs.org/left-pad/-/left-pad-1.3.0.tgz',
                    },
                    'node_modules/app': { resolved: 'kits/app', link: true },
                },
            }),
        );
        fs.writeFileSync(
            path.join(frontendDir, 'package.json'),
            JSON.stringify({
                name: 'frontend',
                private: true,
                dependencies: { clsx: '^2.1.1' },
            }),
        );

        // Everything it needs is in the lock already, so npm never asks the
        // registry, and an empty cache proves it.
        process.env.npm_config_offline = 'true';
        process.env.npm_config_cache = path.join(tmp, 'npm-cache');

        try {
            lockFrontend({
                root,
                frontendDir,
                workspaces: ['kits/app'],
                log: () => {},
            });

            const lock = JSON.parse(
                fs.readFileSync(
                    path.join(frontendDir, 'package-lock.json'),
                    'utf8',
                ),
            );

            assert.deepEqual(lock.packages, {
                '': { name: 'frontend', dependencies: { clsx: '^2.1.1' } },
                'node_modules/clsx': clsx,
            });
        } finally {
            for (const [key, value] of Object.entries(env)) {
                if (value === undefined) {
                    delete process.env[`npm_config_${key}`];
                } else {
                    process.env[`npm_config_${key}`] = value;
                }
            }

            fs.rmSync(tmp, { recursive: true, force: true });
        }
    });
});

void describe('exportKit', () => {
    let tmp;
    let root;

    function write(file, contents) {
        fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
        fs.writeFileSync(
            path.join(root, file),
            typeof contents === 'string'
                ? contents
                : JSON.stringify(contents, null, 4) + '\n',
        );
    }

    function track() {
        execFileSync('git', ['add', '-A', '.'], { cwd: root });
    }

    function exportTo(out, options = {}) {
        return exportKit({
            root,
            kit: 'demo',
            out,
            skipLock: true,
            // The fixture's files are staged, never committed: only the test
            // for it checks the working tree is clean.
            allowDirty: true,
            log: () => {},
            ...options,
        });
    }

    function read(out, file) {
        return fs.readFileSync(path.join(out, file), 'utf8');
    }

    before(() => {
        tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'export-kit-test-'));
        root = path.join(tmp, 'repo');
        fs.mkdirSync(root);
        execFileSync('git', ['init', '-q'], { cwd: root });

        write('composer.json', {
            name: 'fixture/monorepo',
            require: { php: '^8.5', 'laravel/octane': '^2.0' },
        });
        write('package.json', {
            private: true,
            workspaces: ['packages/*', 'kits/*'],
            dependencies: { '@fixture/ui': '0.0.0', react: '^19.0.0' },
        });
        write(
            '.env.example',
            'APP_URL=http://localhost:8000\nDB_CONNECTION=pgsql\n',
        );
        write(
            'README.md',
            '<!-- @monorepo-only:start -->\n# Monorepo\n<!-- @monorepo-only:end -->\n\n## The app\n',
        );
        write(
            'resources/js/app.ts',
            [
                "import { Button } from '@fixture/ui/button';",
                "export { cn } from '@fixture/ui/utils';",
                'export const load = (name: string) => import(`@fixture/ui/${name}`);',
                '',
            ].join('\n'),
        );
        write('resources/js/e2e.ts', 'export {};\n');
        write('packages/ui/package.json', {
            name: '@fixture/ui',
            dependencies: { clsx: '^2.1.1' },
        });
        write(
            'packages/ui/src/components/ui/button.tsx',
            "import { cn } from '../../lib/utils';\nexport const Button = cn;\n",
        );
        write('packages/ui/src/lib/utils.ts', 'export const cn = () => "";\n');
        write('kits/demo/kit.json', {
            name: 'demo',
            repository: 'fixture/starter-demo',
            readme: 'kits/demo/README.md',
            exclude: ['resources/js/e2e.ts'],
            inline: [
                {
                    package: '@fixture/ui',
                    from: 'packages/ui/src/',
                    to: 'resources/js/',
                    imports: {
                        '@fixture/ui/utils': '@/lib/utils',
                        '@fixture/ui/': '@/components/ui/',
                    },
                },
            ],
            copy: [{ from: 'kits/demo/cors.php', to: 'config/cors.php' }],
            composer: {
                name: 'fixture/starter-demo',
                require: { 'laravel/octane': null },
            },
            package: { scripts: { dev: 'vite' } },
            env: { APP_URL: 'http://localhost', DB_CONNECTION: 'sqlite' },
        });
        write(
            'kits/demo/README.md',
            '# Demo kit\n\n<!-- @monorepo-only:start -->\nIn the monorepo.\n<!-- @monorepo-only:end -->\n',
        );
        write('kits/demo/cors.php', '<?php return [];\n');
        fs.symlinkSync('README.md', path.join(root, 'link.md'));
        track();

        write('untracked.txt', 'not tracked\n');
    });

    after(() => {
        fs.rmSync(tmp, { recursive: true, force: true });
    });

    void test('exports a standalone app', () => {
        const out = exportTo(path.join(tmp, 'out'));

        // Tracked files only, minus the monorepo's own and the excluded.
        assert.ok(fs.existsSync(path.join(out, 'resources/js/app.ts')));
        assert.ok(!fs.existsSync(path.join(out, 'untracked.txt')));
        assert.ok(!fs.existsSync(path.join(out, 'resources/js/e2e.ts')));
        assert.ok(!fs.existsSync(path.join(out, 'kits')));
        assert.ok(!fs.existsSync(path.join(out, 'packages')));
        assert.ok(fs.lstatSync(path.join(out, 'link.md')).isSymbolicLink());

        // Inlined, with imports rewritten.
        assert.ok(fs.existsSync(path.join(out, 'resources/js/lib/utils.ts')));
        assert.equal(
            read(out, 'resources/js/components/ui/button.tsx'),
            "import { cn } from '../../lib/utils';\nexport const Button = cn;\n",
        );
        assert.equal(
            read(out, 'resources/js/app.ts'),
            [
                "import { Button } from '@/components/ui/button';",
                "export { cn } from '@/lib/utils';",
                'export const load = (name: string) => import(`@/components/ui/${name}`);',
                '',
            ].join('\n'),
        );

        // Copied, patched and prepended.
        assert.equal(read(out, 'config/cors.php'), '<?php return [];\n');

        const composer = JSON.parse(read(out, 'composer.json'));
        assert.equal(composer.name, 'fixture/starter-demo');
        assert.deepEqual(composer.require, { php: '^8.5' });

        const pkg = JSON.parse(read(out, 'package.json'));
        assert.equal(pkg.workspaces, undefined);
        assert.deepEqual(pkg.dependencies, {
            clsx: '^2.1.1',
            react: '^19.0.0',
        });
        assert.deepEqual(pkg.scripts, { dev: 'vite' });

        assert.equal(
            read(out, '.env.example'),
            'APP_URL=http://localhost\nDB_CONNECTION=sqlite\n',
        );
        assert.equal(read(out, 'README.md'), '# Demo kit\n\n## The app\n');
    });

    void test('refuses a file that still names a workspace package', () => {
        write(
            'resources/css/app.css',
            '@import url(@fixture/ui/styles.css);\n',
        );
        track();

        try {
            assert.throws(
                () => exportTo(path.join(tmp, 'leftover')),
                (error) =>
                    error instanceof ExportError &&
                    error.message.includes(
                        'resources/css/app.css (@fixture/ui)',
                    ),
            );
        } finally {
            execFileSync(
                'git',
                ['rm', '-q', '--cached', 'resources/css/app.css'],
                {
                    cwd: root,
                },
            );
            fs.rmSync(path.join(root, 'resources/css'), { recursive: true });
        }
    });

    void test('refuses a file that still mentions what the kit forbids', () => {
        const manifest = JSON.parse(
            fs.readFileSync(path.join(root, 'kits/demo/kit.json'), 'utf8'),
        );
        write('kits/demo/kit.json', {
            ...manifest,
            exclude: [...manifest.exclude, 'app/Demo/'],
            forbid: ['App\\Demo\\'],
        });
        write('app/Demo/Thing.php', '<?php namespace App\\Demo;\n');
        write(
            'app/Http/Kept.php',
            '<?php\nuse App\\Demo\\Thing; // @monorepo-only\n',
        );
        track();

        try {
            // Tagged, the reference goes with the export.
            const out = exportTo(path.join(tmp, 'forbid-tagged'));
            assert.ok(!fs.existsSync(path.join(out, 'app/Demo')));
            assert.equal(read(out, 'app/Http/Kept.php'), '<?php\n');

            // Untagged, it stays, and the export refuses to finish.
            write('app/Http/Kept.php', '<?php\nuse App\\Demo\\Thing;\n');
            track();

            assert.throws(
                () => exportTo(path.join(tmp, 'forbid-leftover')),
                (error) =>
                    error instanceof ExportError &&
                    error.message.includes('app/Http/Kept.php (App\\Demo\\)'),
            );
        } finally {
            write('kits/demo/kit.json', manifest);
            execFileSync(
                'git',
                ['rm', '-q', '-r', '--cached', 'app/Demo', 'app/Http'],
                { cwd: root },
            );
            fs.rmSync(path.join(root, 'app'), { recursive: true });
            track();
        }
    });

    void test('refuses a file whose path has what the kit forbids', () => {
        const manifest = JSON.parse(
            fs.readFileSync(path.join(root, 'kits/demo/kit.json'), 'utf8'),
        );
        write('kits/demo/kit.json', { ...manifest, forbid: ['Demo'] });
        // Nothing in the text or the bytes, only the paths.
        write('resources/js/DemoBanner.tsx', 'export {};\n');
        fs.writeFileSync(
            path.join(root, 'Demo.png'),
            Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00]),
        );
        track();

        try {
            assert.throws(
                () => exportTo(path.join(tmp, 'forbid-path')),
                (error) =>
                    error instanceof ExportError &&
                    error.message.includes(
                        'resources/js/DemoBanner.tsx (Demo, in its path)',
                    ) &&
                    error.message.includes('Demo.png (Demo, in its path)'),
            );
        } finally {
            write('kits/demo/kit.json', manifest);
            execFileSync(
                'git',
                [
                    'rm',
                    '-q',
                    '--cached',
                    'resources/js/DemoBanner.tsx',
                    'Demo.png',
                ],
                { cwd: root },
            );
            fs.rmSync(path.join(root, 'resources/js/DemoBanner.tsx'));
            fs.rmSync(path.join(root, 'Demo.png'));
            track();
        }
    });

    void test('refuses a binary file whose bytes have what the kit forbids', () => {
        const manifest = JSON.parse(
            fs.readFileSync(path.join(root, 'kits/demo/kit.json'), 'utf8'),
        );
        write('kits/demo/kit.json', {
            ...manifest,
            forbid: ['Keyring Example'],
        });
        // A NUL byte makes it binary; the name is in its metadata.
        fs.mkdirSync(path.join(root, 'public'), { recursive: true });
        fs.writeFileSync(
            path.join(root, 'public/logo.png'),
            Buffer.concat([
                Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00]),
                Buffer.from('tEXtTitle\0Keyring Example'),
            ]),
        );
        track();

        try {
            assert.throws(
                () => exportTo(path.join(tmp, 'forbid-bytes')),
                (error) =>
                    error instanceof ExportError &&
                    error.message.includes('public/logo.png (Keyring Example)'),
            );
        } finally {
            write('kits/demo/kit.json', manifest);
            execFileSync('git', ['rm', '-q', '--cached', 'public/logo.png'], {
                cwd: root,
            });
            fs.rmSync(path.join(root, 'public'), { recursive: true });
            track();
        }
    });

    void test('only leaves the lockfiles it rewrites out of the forbid scan', () => {
        const manifest = JSON.parse(
            fs.readFileSync(path.join(root, 'kits/demo/kit.json'), 'utf8'),
        );
        write('kits/demo/kit.json', { ...manifest, forbid: ['maizzle'] });
        // The root's package-lock.json is rewritten by step 8 (skipped
        // here), so it may still list what the kit removed; any other file
        // with "lock" in its name may not.
        write('package-lock.json', {
            packages: { 'node_modules/maizzle': {} },
        });
        write('resources/js/yarn.lock', 'maizzle@1.0.0:\n');
        write('config/clock-lock.json', '{"maizzle": true}\n');
        track();

        try {
            assert.throws(
                () => exportTo(path.join(tmp, 'forbid-locks')),
                (error) =>
                    error instanceof ExportError &&
                    error.message.includes(
                        'resources/js/yarn.lock (maizzle)',
                    ) &&
                    error.message.includes(
                        'config/clock-lock.json (maizzle)',
                    ) &&
                    !error.message.includes('package-lock.json (maizzle)'),
            );
        } finally {
            write('kits/demo/kit.json', manifest);
            execFileSync(
                'git',
                [
                    'rm',
                    '-q',
                    '--cached',
                    'package-lock.json',
                    'resources/js/yarn.lock',
                    'config/clock-lock.json',
                ],
                { cwd: root },
            );
            fs.rmSync(path.join(root, 'package-lock.json'));
            fs.rmSync(path.join(root, 'resources/js/yarn.lock'));
            fs.rmSync(path.join(root, 'config'), { recursive: true });
            track();
        }
    });

    void test('refuses a monorepo-only tag in a comment it does not recognise', () => {
        for (const [file, contents] of [
            [
                'resources/views/welcome.blade.php',
                '<p>Hi</p>\n{{-- @monorepo-only --}}<a href="/demo">Demo</a>\n',
            ],
            ['config/php.ini', 'memory_limit=1G ; @monorepo-only\n'],
            [
                'database/seed.sql',
                "INSERT INTO x VALUES ('demo'); -- @monorepo-only\n",
            ],
        ]) {
            write(file, contents);
            track();

            try {
                assert.throws(
                    () =>
                        exportTo(
                            path.join(tmp, `unknown-tag-${path.extname(file)}`),
                        ),
                    (error) =>
                        error instanceof ExportError &&
                        error.message.includes('@monorepo-only in them') &&
                        error.message.includes(`\n  ${file} (@monorepo-only)`),
                    file,
                );
            } finally {
                execFileSync('git', ['rm', '-q', '--cached', file], {
                    cwd: root,
                });
                fs.rmSync(path.join(root, file));
                track();
            }
        }
    });

    void test('refuses a symlink that points outside the export', () => {
        for (const [index, link] of [
            '../outside.md',
            '/etc/passwd',
            'resources/../../x',
        ].entries()) {
            fs.symlinkSync(link, path.join(root, 'escape.md'));
            track();

            try {
                assert.throws(
                    () => exportTo(path.join(tmp, `symlink-out-${index}`)),
                    (error) =>
                        error instanceof ExportError &&
                        error.message.includes(
                            `point outside the export:\n  escape.md -> ${link}`,
                        ),
                    link,
                );
            } finally {
                execFileSync('git', ['rm', '-q', '--cached', 'escape.md'], {
                    cwd: root,
                });
                fs.rmSync(path.join(root, 'escape.md'));
                track();
            }
        }

        // One inside the export is copied, and listed.
        const logged = [];
        const out = exportTo(path.join(tmp, 'symlink-in'), {
            log: (line) => logged.push(line),
        });

        assert.equal(fs.readlinkSync(path.join(out, 'link.md')), 'README.md');
        assert.ok(logged.includes('  symlink: link.md -> README.md'));
    });

    void test('refuses a symlink that leaves the export through another symlink', () => {
        // Lexically, leak's target stays inside: up/.. cancels out. On the
        // disk, up is a/, and the rest climbs out of the export.
        const dir = 'a/b/c/d/e/f/g/h';
        const leak = `up/${'../'.repeat(9)}etc/hostname`;

        fs.mkdirSync(path.join(root, dir), { recursive: true });
        fs.symlinkSync('../../../../../../..', path.join(root, dir, 'up'));
        fs.symlinkSync(leak, path.join(root, dir, 'leak'));
        track();

        try {
            assert.throws(
                () => exportTo(path.join(tmp, 'symlink-chained')),
                (error) =>
                    error instanceof ExportError &&
                    // Outside where /etc/hostname exists, dangling where not.
                    /point (outside the export|at nothing in the export)/.test(
                        error.message,
                    ) &&
                    error.message.includes(`${dir}/leak -> ${leak}`) &&
                    !error.message.includes(`${dir}/up ->`),
            );
        } finally {
            execFileSync('git', ['rm', '-q', '-r', '--cached', 'a'], {
                cwd: root,
            });
            fs.rmSync(path.join(root, 'a'), { recursive: true });
            track();
        }
    });

    void test('refuses a symlink to a file the export leaves out', () => {
        fs.symlinkSync('resources/js/e2e.ts', path.join(root, 'e2e-link.ts'));
        track();

        try {
            assert.throws(
                () => exportTo(path.join(tmp, 'symlink-dangling')),
                (error) =>
                    error instanceof ExportError &&
                    error.message.includes(
                        'point at nothing in the export (excluded, or not there at all):\n  e2e-link.ts -> resources/js/e2e.ts',
                    ),
            );
        } finally {
            execFileSync('git', ['rm', '-q', '--cached', 'e2e-link.ts'], {
                cwd: root,
            });
            fs.rmSync(path.join(root, 'e2e-link.ts'));
            track();
        }
    });

    void test('refuses kit.json paths outside the export or in .git', () => {
        const manifest = JSON.parse(
            fs.readFileSync(path.join(root, 'kits/demo/kit.json'), 'utf8'),
        );

        try {
            const copyTo = (to) => ({
                copy: [{ from: 'kits/demo/cors.php', to }],
            });

            for (const { patch, message } of [
                {
                    patch: copyTo('../cors.php'),
                    message: /copy\[0\]\.to can't have a \.\./,
                },
                {
                    patch: copyTo('/tmp/cors.php'),
                    message: /copy\[0\]\.to has to be relative/,
                },
                {
                    patch: copyTo('.git/hooks/post-checkout'),
                    message: /copy\[0\]\.to can't be in \.git/,
                },
                {
                    patch: {
                        inline: [{ ...manifest.inline[0], to: '../../app/' }],
                    },
                    message: /inline\[0\]\.to can't have a \.\./,
                },
                {
                    patch: { readme: '../README.md' },
                    message: /readme can't have a \.\./,
                },
                {
                    patch: { readme: '/etc/motd' },
                    message: /readme has to be relative/,
                },
            ]) {
                write('kits/demo/kit.json', { ...manifest, ...patch });

                assert.throws(
                    () => exportTo(path.join(tmp, 'bad-path')),
                    message,
                );
                assert.ok(!fs.existsSync(path.join(tmp, 'bad-path')));
            }
        } finally {
            write('kits/demo/kit.json', manifest);
        }
    });

    void test("leaves out an inlined package's excluded files", () => {
        const manifest = JSON.parse(
            fs.readFileSync(path.join(root, 'kits/demo/kit.json'), 'utf8'),
        );
        write('kits/demo/kit.json', {
            ...manifest,
            inline: [
                {
                    ...manifest.inline[0],
                    exclude: ['packages/ui/src/lib/'],
                    imports: {
                        ...manifest.inline[0].imports,
                        '@fixture/ui/utils': '@/utils',
                    },
                },
            ],
        });
        track();

        try {
            const out = exportTo(path.join(tmp, 'inline-exclude'));

            assert.ok(!fs.existsSync(path.join(out, 'resources/js/lib')));
            assert.ok(
                fs.existsSync(
                    path.join(out, 'resources/js/components/ui/button.tsx'),
                ),
            );
            assert.match(
                read(out, 'resources/js/app.ts'),
                /export \{ cn \} from '@\/utils';/,
            );
        } finally {
            write('kits/demo/kit.json', manifest);
            track();
        }
    });

    void test('formats the code whose imports or monorepo-only lines changed, but the unformatted', () => {
        const manifest = JSON.parse(
            fs.readFileSync(path.join(root, 'kits/demo/kit.json'), 'utf8'),
        );
        // A formatter that marks every file it's given.
        write(
            'kits/demo/format.mjs',
            "import fs from 'node:fs';\nfor (const file of process.argv.slice(2)) fs.appendFileSync(file, '// formatted\\n');\n",
        );
        write(
            'packages/ui/src/components/ui/card.tsx',
            "import { cn } from '@fixture/ui/utils';\nexport const Card = cn;\n",
        );
        write(
            'packages/ui/src/components/panel.tsx',
            "import { cn } from '@fixture/ui/utils';\nexport const Panel = cn;\n",
        );
        write(
            'resources/js/tagged.ts',
            'export const a = 1;\nexport const b = 2; // @monorepo-only\n',
        );
        write('kits/demo/kit.json', {
            ...manifest,
            format: ['node', path.join(root, 'kits/demo/format.mjs')],
            inline: [
                {
                    ...manifest.inline[0],
                    unformatted: ['packages/ui/src/components/ui/'],
                },
            ],
        });
        track();

        try {
            const out = exportTo(path.join(tmp, 'formatted'));

            // The app's own file, and an inlined one, whose imports changed.
            assert.match(read(out, 'resources/js/app.ts'), /\/\/ formatted\n$/);
            assert.match(
                read(out, 'resources/js/components/panel.tsx'),
                /\/\/ formatted\n$/,
            );
            // One that lost a monorepo-only line.
            assert.equal(
                read(out, 'resources/js/tagged.ts'),
                'export const a = 1;\n// formatted\n',
            );
            // A primitive, left as it was but for its import.
            assert.equal(
                read(out, 'resources/js/components/ui/card.tsx'),
                "import { cn } from '@/lib/utils';\nexport const Card = cn;\n",
            );
            // Nothing changed in this one, so it isn't formatted.
            assert.doesNotMatch(
                read(out, 'resources/js/components/ui/button.tsx'),
                /formatted/,
            );
        } finally {
            write('kits/demo/kit.json', manifest);
            execFileSync(
                'git',
                [
                    'rm',
                    '-q',
                    '--cached',
                    'kits/demo/format.mjs',
                    'packages/ui/src/components/ui/card.tsx',
                    'packages/ui/src/components/panel.tsx',
                    'resources/js/tagged.ts',
                ],
                { cwd: root },
            );
            fs.rmSync(path.join(root, 'kits/demo/format.mjs'));
            fs.rmSync(
                path.join(root, 'packages/ui/src/components/ui/card.tsx'),
            );
            fs.rmSync(path.join(root, 'packages/ui/src/components/panel.tsx'));
            fs.rmSync(path.join(root, 'resources/js/tagged.ts'));
            track();
        }
    });

    void test("puts a headless kit's frontend in a package of its own", () => {
        const manifest = JSON.parse(
            fs.readFileSync(path.join(root, 'kits/demo/kit.json'), 'utf8'),
        );
        write('kits/headless/package.json', {
            name: 'headless',
            private: true,
            dependencies: { '@fixture/ui': '0.0.0', react: '^19.0.0' },
            devDependencies: { vite: '^7.0.0' },
        });
        write(
            'kits/headless/src/app.tsx',
            "import { Button } from '@fixture/ui/button';\nexport default Button;\n",
        );
        write('kits/headless/kit.json', {
            name: 'headless',
            repository: 'fixture/starter-headless',
            exclude: ['resources/js/'],
            frontend: {
                dir: 'frontend/',
                workspace: 'kits/headless',
                package: { name: 'frontend' },
            },
            inline: [
                {
                    ...manifest.inline[0],
                    to: 'frontend/src/',
                    imports: { '@fixture/ui/': '@/components/ui/' },
                },
            ],
            copy: [{ from: 'kits/headless/', to: 'frontend/' }],
            composer: { name: 'fixture/starter-headless' },
            package: { dependencies: null, scripts: { build: 'frontend' } },
        });
        track();

        try {
            const out = exportKit({
                root,
                kit: 'headless',
                out: path.join(tmp, 'headless'),
                skipLock: true,
                allowDirty: true,
                log: () => {},
            });

            assert.equal(
                read(out, 'frontend/src/app.tsx'),
                "import { Button } from '@/components/ui/button';\nexport default Button;\n",
            );
            assert.ok(
                fs.existsSync(
                    path.join(out, 'frontend/src/components/ui/button.tsx'),
                ),
            );
            assert.ok(!fs.existsSync(path.join(out, 'frontend/kit.json')));

            // The frontend's package.json gets what's inlined into it.
            assert.deepEqual(JSON.parse(read(out, 'frontend/package.json')), {
                name: 'frontend',
                private: true,
                dependencies: { clsx: '^2.1.1', react: '^19.0.0' },
                devDependencies: { vite: '^7.0.0' },
            });

            // The root's doesn't, and gets its own patch.
            const pkg = JSON.parse(read(out, 'package.json'));
            assert.equal(pkg.dependencies, undefined);
            assert.deepEqual(pkg.scripts, { build: 'frontend' });
        } finally {
            execFileSync(
                'git',
                ['rm', '-q', '-r', '--cached', 'kits/headless'],
                { cwd: root },
            );
            fs.rmSync(path.join(root, 'kits/headless'), { recursive: true });
            track();
        }
    });

    void test('refuses a frontend without a directory or a workspace', () => {
        const manifest = JSON.parse(
            fs.readFileSync(path.join(root, 'kits/demo/kit.json'), 'utf8'),
        );

        try {
            for (const frontend of [
                { dir: 'frontend', workspace: 'kits/demo' },
                { dir: '../frontend/', workspace: 'kits/demo' },
                { dir: 'frontend/' },
            ]) {
                write('kits/demo/kit.json', { ...manifest, frontend });

                assert.throws(
                    () => exportTo(path.join(tmp, 'bad-frontend')),
                    /frontend needs a `dir`/,
                );
            }

            // A directory with no package.json, or none at all, is no
            // workspace to take a lock from.
            for (const workspace of ['kits/demo', 'kits/nowhere', 'vendor']) {
                write('kits/demo/kit.json', {
                    ...manifest,
                    frontend: { dir: 'frontend/', workspace },
                });

                assert.throws(
                    () => exportTo(path.join(tmp, 'bad-frontend')),
                    /isn't one of the monorepo's workspaces/,
                );
            }
        } finally {
            write('kits/demo/kit.json', manifest);
        }
    });

    void test('refuses uncommitted changes, which would ship, unless allowed', () => {
        const git = (...args) =>
            execFileSync(
                'git',
                [
                    '-c',
                    'user.name=Test',
                    '-c',
                    'user.email=test@example.invalid',
                    '-c',
                    'commit.gpgsign=false',
                    ...args,
                ],
                { cwd: root },
            );
        const composer = fs.readFileSync(path.join(root, 'composer.json'));

        git('commit', '-q', '-m', 'fixture');

        try {
            // A clean tree exports, untracked files and all left behind.
            exportTo(path.join(tmp, 'clean'), { allowDirty: false });

            // A Keyring checkout linked in, uncommitted.
            write('composer.json', {
                ...JSON.parse(composer.toString()),
                repositories: [{ type: 'path', url: '/home/me/keyring' }],
            });

            assert.throws(
                () => exportTo(path.join(tmp, 'dirty'), { allowDirty: false }),
                (error) =>
                    error instanceof ExportError &&
                    error.message.includes('uncommitted changes') &&
                    error.message.includes('composer.json'),
            );
            assert.ok(!fs.existsSync(path.join(tmp, 'dirty')));

            // Staged is still uncommitted.
            track();
            assert.throws(
                () => exportTo(path.join(tmp, 'dirty'), { allowDirty: false }),
                /uncommitted changes/,
            );

            const out = exportTo(path.join(tmp, 'dirty'), { allowDirty: true });
            assert.match(read(out, 'composer.json'), /\/home\/me\/keyring/);
        } finally {
            fs.writeFileSync(path.join(root, 'composer.json'), composer);
            track();
        }
    });

    void test('only writes outside the repository', () => {
        assert.throws(
            () => exportTo(path.join(root, 'build')),
            /outside the repository/,
        );
        assert.throws(() => exportTo(tmp), /outside the repository/);
    });

    void test('only empties an earlier export with --force', () => {
        const other = path.join(tmp, 'other');
        fs.mkdirSync(other);
        fs.writeFileSync(path.join(other, 'keep.txt'), 'mine\n');

        assert.throws(() => exportTo(other), /not empty/);
        assert.throws(
            () => exportTo(other, { force: true }),
            /doesn't look like an earlier export/,
        );
        assert.ok(fs.existsSync(path.join(other, 'keep.txt')));

        const out = path.join(tmp, 'again');
        exportTo(out);
        fs.writeFileSync(path.join(out, 'stale.txt'), 'old\n');
        exportTo(out, { force: true });
        assert.ok(!fs.existsSync(path.join(out, 'stale.txt')));
    });

    void test('refuses a kit name that is not a plain directory name', () => {
        assert.throws(
            () => exportTo(path.join(tmp, 'bad'), { kit: '../demo' }),
            /no kit called/,
        );
    });
});
