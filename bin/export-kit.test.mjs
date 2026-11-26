import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
    applyEnv,
    mergePatch,
    rewriteImports,
    stripMonorepoOnly,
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

    void test('leaves other specifiers alone', () => {
        const source =
            "import x from '@keyringjs/keyring';\nimport y from '@keyringjs/theme/fonts.css';";

        assert.equal(rewriteImports(source, rules), source);
    });
});
