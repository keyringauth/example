#!/usr/bin/env node
/**
 * Exports one starter kit from this monorepo as a complete, standalone
 * Laravel app: the shape `laravel new --using=keyringphp/starter-<kit>`
 * installs, and what CI pushes to each kit's read-only repository.
 *
 *     node bin/export-kit.mjs <kit> <outdir> [--force] [--skip-lock]
 *
 * Driven by kits/<kit>/kit.json. The steps, in order:
 *
 *   1. Copy every file git tracks (or would track) in the working tree,
 *      minus the monorepo's own tooling and the kit's `exclude` list.
 *   2. Inline the workspace packages the kit lists under `inline`: copy their
 *      files into the app, rewrite imports of the package to the app's paths,
 *      and add the package's dependencies to the app's package.json.
 *   3. Copy the kit's `copy` entries over the result (a headless kit's
 *      frontend, or config that replaces the shared backend's).
 *   4. Drop text tagged monorepo-only (see stripMonorepoOnly below), and
 *      run the files whose imports changed through the kit's `format`
 *      command (from the monorepo root, which has the node_modules).
 *   5. Apply `composer` and `package` to composer.json and package.json as
 *      JSON merge patches (RFC 7396: null removes a key), and `env` to
 *      .env.example.
 *   6. Prepend the kit's `readme` to the README.
 *   7. Update package-lock.json and composer.lock to match, without moving
 *      any version: packages the kit removed leave the locks, and nothing
 *      else changes (needs npm and composer; --skip-lock leaves them as
 *      copied).
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');

// Never part of any kit: the kits' manifests and frontends (a kit copies its
// own), the shared packages (a kit inlines what it uses), the export tooling
// in bin/ and the monorepo's CI.
const MONOREPO_ONLY = ['kits/', 'packages/', 'bin/', '.github/'];

const MARKER = '@monorepo-only';

function usage(message) {
    if (message) {
        console.error(`export-kit: ${message}\n`);
    }

    console.error(
        'Usage: node bin/export-kit.mjs <kit> <outdir> [--force] [--skip-lock]\n\n' +
            `Kits: ${listKits().join(', ') || '(none)'}`,
    );
    process.exit(1);
}

function fail(message) {
    console.error(`export-kit: ${message}`);
    process.exit(1);
}

function listKits() {
    const dir = path.join(root, 'kits');

    if (!fs.existsSync(dir)) {
        return [];
    }

    return fs
        .readdirSync(dir)
        .filter((name) => fs.existsSync(path.join(dir, name, 'kit.json')))
        .sort();
}

function readJson(file) {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeJson(file, data) {
    fs.writeFileSync(file, JSON.stringify(data, null, 4) + '\n');
}

/** Whether `file` is `entry`, or inside it when `entry` ends with a slash. */
function matches(file, entry) {
    return entry.endsWith('/') ? file.startsWith(entry) : file === entry;
}

/** RFC 7396 JSON merge patch, keeping the target's key order. */
export function mergePatch(target, patch) {
    if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) {
        return patch;
    }

    const result =
        target !== null && typeof target === 'object' && !Array.isArray(target)
            ? { ...target }
            : {};

    for (const [key, value] of Object.entries(patch)) {
        if (value === null) {
            delete result[key];
        } else {
            result[key] = mergePatch(result[key], value);
        }
    }

    return result;
}

/**
 * Drops what only makes sense in the monorepo: any line containing the
 * marker on its own, and everything from a line containing the marker
 * followed by ":start" through the line with the marker and ":end". The
 * marker sits in whatever comment the file type allows (`// ...`, `<!-- -->`).
 */
export function stripMonorepoOnly(text, file = 'file') {
    if (!text.includes(MARKER)) {
        return text;
    }

    const out = [];
    let inBlock = false;
    let closed = false;

    for (const line of text.split('\n')) {
        if (line.includes(`${MARKER}:start`)) {
            if (inBlock) {
                throw new Error(`${file}: nested ${MARKER} block`);
            }

            inBlock = true;
        } else if (line.includes(`${MARKER}:end`)) {
            if (!inBlock) {
                throw new Error(`${file}: ${MARKER} end without a start`);
            }

            inBlock = false;
            closed = true;
        } else if (!inBlock && !line.includes(MARKER)) {
            // A block set apart by blank lines leaves one blank line, not two.
            if (!(closed && line.trim() === '' && out.at(-1)?.trim() === '')) {
                out.push(line);
            }

            closed = false;
        }
    }

    if (inBlock) {
        throw new Error(`${file}: unclosed ${MARKER} block`);
    }

    return out.join('\n');
}

/**
 * Sets each key in .env-style text: a string value becomes KEY=value, and
 * { value, commented: true } becomes "# KEY=value", the form Laravel's own
 * .env.example uses for the database lines the installer uncomments. A key
 * that isn't there yet is added at the end.
 */
export function applyEnv(text, overrides) {
    const lines = text.split('\n');

    for (const [key, spec] of Object.entries(overrides)) {
        const { value, commented = false } =
            typeof spec === 'string' ? { value: spec } : spec;
        const line = `${commented ? '# ' : ''}${key}=${value}`;
        const pattern = new RegExp(`^(#\\s*)?${key}=`);
        const index = lines.findIndex((existing) => pattern.test(existing));

        if (index === -1) {
            while (lines.length && lines.at(-1) === '') {
                lines.pop();
            }

            lines.push(line, '');
        } else {
            lines[index] = line;
        }
    }

    return lines.join('\n');
}

/**
 * Rewrites quoted module specifiers. A rule ending in a slash rewrites every
 * specifier starting with it; any other rule only the exact specifier. The
 * longest matching rule wins.
 */
export function rewriteImports(text, rules) {
    const sorted = Object.entries(rules).sort(
        ([a], [b]) => b.length - a.length,
    );

    return text.replace(/(['"])([^'"\s]+)\1/g, (match, quote, specifier) => {
        for (const [from, to] of sorted) {
            if (
                from.endsWith('/')
                    ? specifier.startsWith(from)
                    : specifier === from
            ) {
                return quote + to + specifier.slice(from.length) + quote;
            }
        }

        return match;
    });
}

function isText(buffer) {
    return !buffer.includes(0);
}

function trackedFiles() {
    const output = execFileSync(
        'git',
        ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
        { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
    );

    return [...new Set(output.split('\0').filter(Boolean))]
        .filter((file) => fs.existsSync(path.join(root, file)))
        .sort();
}

function copyFile(from, to) {
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
    fs.chmodSync(to, fs.statSync(from).mode);
}

function run(command, args, cwd) {
    console.log(`  $ ${command} ${args.join(' ')}`);
    execFileSync(command, args, { cwd, stdio: 'inherit' });
}

function main() {
    const args = process.argv.slice(2);
    const flags = new Set(args.filter((arg) => arg.startsWith('--')));
    const [kitName, outArg] = args.filter((arg) => !arg.startsWith('--'));

    for (const flag of flags) {
        if (!['--force', '--skip-lock'].includes(flag)) {
            usage(`unknown option ${flag}`);
        }
    }

    if (!kitName || !outArg) {
        usage();
    }

    const manifestPath = path.join(root, 'kits', kitName, 'kit.json');

    if (!fs.existsSync(manifestPath)) {
        usage(`no kit called "${kitName}" (kits/${kitName}/kit.json)`);
    }

    const kit = {
        exclude: [],
        copy: [],
        inline: [],
        composer: {},
        package: {},
        env: {},
        ...readJson(manifestPath),
    };

    if (kit.name !== kitName) {
        fail(`kits/${kitName}/kit.json says its name is "${kit.name}"`);
    }

    const out = path.resolve(outArg);

    if (
        out === root ||
        root.startsWith(out + path.sep) ||
        out.startsWith(root + path.sep)
    ) {
        fail('the output directory has to be outside the repository');
    }

    if (fs.existsSync(out) && fs.readdirSync(out).length > 0) {
        if (!flags.has('--force')) {
            fail(`${out} is not empty (--force empties it first)`);
        }

        fs.rmSync(out, { recursive: true, force: true });
    }

    fs.mkdirSync(out, { recursive: true });

    console.log(`Exporting ${kit.name} to ${out}`);

    // 1. The app itself.
    const files = trackedFiles();
    const skip = [...MONOREPO_ONLY, ...kit.exclude];
    const written = new Set();

    for (const file of files) {
        if (!skip.some((entry) => matches(file, entry))) {
            copyFile(path.join(root, file), path.join(out, file));
            written.add(file);
        }
    }

    // 2. Workspace packages, inlined.
    const workspaceNames = fs
        .readdirSync(path.join(root, 'packages'))
        .filter((dir) =>
            fs.existsSync(path.join(root, 'packages', dir, 'package.json')),
        )
        .map(
            (dir) =>
                readJson(path.join(root, 'packages', dir, 'package.json')).name,
        );

    const importRules = {};
    const inlined = new Set();
    const inlinedDependencies = {};

    for (const entry of kit.inline) {
        const sources = files.filter((file) => matches(file, entry.from));

        if (sources.length === 0) {
            fail(`inline: nothing tracked at ${entry.from}`);
        }

        for (const file of sources) {
            const target = entry.from.endsWith('/')
                ? entry.to + file.slice(entry.from.length)
                : entry.to;

            if (written.has(target)) {
                fail(`inline: ${file} would overwrite the app's ${target}`);
            }

            copyFile(path.join(root, file), path.join(out, target));
            written.add(target);
            inlined.add(target);
        }

        Object.assign(importRules, entry.imports ?? {});

        const packageDir = path.join(
            root,
            'packages',
            path.relative('packages', entry.from).split(path.sep)[0],
        );
        const manifest = readJson(path.join(packageDir, 'package.json'));

        if (manifest.name !== entry.package) {
            fail(
                `inline: ${entry.from} belongs to ${manifest.name}, not ${entry.package}`,
            );
        }

        Object.assign(inlinedDependencies, manifest.dependencies ?? {});
    }

    // 3. The kit's own files, over the top.
    for (const entry of kit.copy) {
        const sources = files.filter(
            (file) =>
                matches(file, entry.from) &&
                path.basename(file) !== 'kit.json' &&
                !(entry.exclude ?? []).some((skip) => matches(file, skip)),
        );

        if (sources.length === 0) {
            fail(`copy: nothing tracked at ${entry.from}`);
        }

        for (const file of sources) {
            const target = entry.from.endsWith('/')
                ? entry.to + file.slice(entry.from.length)
                : entry.to;

            copyFile(path.join(root, file), path.join(out, target));
            written.add(target);
        }
    }

    // 4. Imports of inlined packages, and monorepo-only text.
    const rewritten = [];

    for (const file of written) {
        const target = path.join(out, file);
        const buffer = fs.readFileSync(target);

        if (!isText(buffer)) {
            continue;
        }

        const original = buffer.toString('utf8');
        let text = stripMonorepoOnly(original, file);

        if (/\.(c|m)?(j|t)sx?$|\.vue$|\.css$/.test(file)) {
            const before = text;
            text = rewriteImports(text, importRules);

            if (text !== before && !inlined.has(file)) {
                rewritten.push(file);
            }
        }

        if (text !== original) {
            fs.writeFileSync(target, text);
        }
    }

    // A rewritten import can change how a line wraps, so the files whose
    // imports changed go through the kit's formatter. It runs from here, with
    // the monorepo's node_modules, since the export has none yet.
    if (kit.format && rewritten.length > 0) {
        const [command, ...formatArgs] = kit.format;

        execFileSync(
            command,
            [...formatArgs, ...rewritten.map((file) => path.join(out, file))],
            { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] },
        );
    }

    // 5. composer.json, package.json and .env.example.
    const composerPath = path.join(out, 'composer.json');
    const composerBefore = readJson(composerPath);
    const composerAfter = mergePatch(composerBefore, kit.composer);
    const removedPackages = ['require', 'require-dev'].flatMap((section) =>
        Object.keys(composerBefore[section] ?? {}).filter(
            (name) =>
                !composerAfter.require?.[name] &&
                !composerAfter['require-dev']?.[name],
        ),
    );

    writeJson(composerPath, composerAfter);

    const packagePath = path.join(out, 'package.json');
    const pkg = readJson(packagePath);

    delete pkg.workspaces;

    for (const section of [
        'dependencies',
        'devDependencies',
        'optionalDependencies',
    ]) {
        for (const name of workspaceNames) {
            delete pkg[section]?.[name];
        }
    }

    for (const [name, range] of Object.entries(inlinedDependencies)) {
        if (!pkg.dependencies?.[name] && !pkg.devDependencies?.[name]) {
            pkg.dependencies[name] = range;
        }
    }

    pkg.dependencies = Object.fromEntries(
        Object.entries(pkg.dependencies).sort(([a], [b]) => a.localeCompare(b)),
    );

    writeJson(packagePath, mergePatch(pkg, kit.package));

    const envPath = path.join(out, '.env.example');

    if (Object.keys(kit.env).length > 0) {
        fs.writeFileSync(
            envPath,
            applyEnv(fs.readFileSync(envPath, 'utf8'), kit.env),
        );
    }

    // 6. The README.
    if (kit.readme) {
        const intro = fs
            .readFileSync(path.join(root, kit.readme), 'utf8')
            .trimEnd();
        const readmePath = path.join(out, 'README.md');
        const body = fs.existsSync(readmePath)
            ? fs.readFileSync(readmePath, 'utf8').trimStart()
            : '';

        fs.writeFileSync(readmePath, `${intro}\n\n${body}`.trimEnd() + '\n');
    }

    // Nothing may still point at the workspace.
    const leftovers = [];

    for (const file of written) {
        const buffer = fs.readFileSync(path.join(out, file));

        if (!isText(buffer) || /\.lock$|-lock\.json$/.test(file)) {
            continue;
        }

        const text = buffer.toString('utf8');

        for (const name of workspaceNames) {
            if (text.includes(`'${name}`) || text.includes(`"${name}`)) {
                leftovers.push(`${file} (${name})`);
            }
        }

        if (text.includes('packages/')) {
            console.warn(
                `  warning: ${file} mentions packages/, which the export doesn't have`,
            );
        }
    }

    if (leftovers.length > 0) {
        fail(
            'these files still refer to workspace packages, so add an inline ' +
                `entry or import rule for them:\n  ${leftovers.join('\n  ')}`,
        );
    }

    // 7. Lockfiles to match.
    if (!flags.has('--skip-lock')) {
        console.log('Updating the lockfiles');
        run(
            'npm',
            [
                'install',
                '--package-lock-only',
                '--ignore-scripts',
                '--no-audit',
                '--no-fund',
            ],
            out,
        );

        // npm names the lockfile's root after the directory; name it after
        // the kit's repository instead, so every export writes the same file.
        const lockPath = path.join(out, 'package-lock.json');
        const lock = readJson(lockPath);
        lock.name = (kit.repository ?? `starter-${kit.name}`).split('/').pop();
        writeJson(lockPath, lock);

        run(
            'composer',
            [
                'update',
                '--lock',
                '--no-install',
                '--no-scripts',
                '--no-plugins',
                '--no-interaction',
            ],
            out,
        );

        // Packages the kit took out of composer.json leave the lock, with
        // whatever only they needed. Nothing else changes version.
        if (removedPackages.length > 0) {
            run(
                'composer',
                [
                    'remove',
                    '--unused',
                    '--no-install',
                    '--no-scripts',
                    '--no-plugins',
                    '--no-interaction',
                ],
                out,
            );
        }
    }

    console.log(`Done: ${out}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
    main();
}
