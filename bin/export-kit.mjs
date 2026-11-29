#!/usr/bin/env node
/**
 * Exports one starter kit from this monorepo as a complete, standalone
 * Laravel app: the shape `laravel new --using=keyringphp/starter-<kit>`
 * installs, and what CI pushes to each kit's read-only repository.
 *
 *     node bin/export-kit.mjs <kit> <outdir> [--force] [--skip-lock] [--allow-dirty]
 *
 * Driven by kits/<kit>/kit.json. It refuses a working tree whose tracked
 * files have changes git hasn't committed, since what it copies is the
 * working tree: a Keyring checkout linked for local work (a path repository
 * in composer.json, a `file:` dependency in package.json) would ship with
 * the export. --allow-dirty exports the working tree as it is anyway. The
 * steps, in order:
 *
 *   1. Copy every file git tracks, as it is in the working tree, minus the
 *      monorepo's own tooling and the kit's `exclude` list. Untracked files
 *      are never exported, and symlinks are copied as symlinks.
 *   2. Inline the workspace packages the kit lists under `inline`: copy their
 *      files (minus the entry's `exclude`) into the app, rewrite imports of
 *      the package to the app's paths, and add the package's dependencies to
 *      the app's package.json.
 *   3. Copy the kit's `copy` entries over the result (a headless kit's
 *      frontend, or config that replaces the shared backend's).
 *   4. Drop text tagged monorepo-only (see stripMonorepoOnly below), and
 *      run the code whose imports or monorepo-only lines changed through the
 *      kit's `format` command (from the monorepo root, which has the
 *      node_modules), but for inlined files under the entry's `unformatted`
 *      paths.
 *   5. Apply `composer` and `package` to composer.json and package.json as
 *      JSON merge patches (RFC 7396: null removes a key), and `env` to
 *      .env.example. A headless kit's `frontend` is an npm package of its
 *      own: it gets the dependencies of what's inlined into it, its own
 *      `package` patch, and only its files get those packages' imports.
 *   6. Prepend the kit's `readme`, without its monorepo-only text, to the
 *      README.
 *   7. Refuse to finish while any file still names a workspace package, or
 *      mentions anything in the kit's `forbid` list, in its text, its bytes
 *      or its path, or still has the monorepo-only tag in it (a tag in a
 *      comment style stripMonorepoOnly doesn't know), or is a symlink that
 *      points outside the export. Only the lockfiles step 8 rewrites are
 *      left out of the text scan until then.
 *   8. Update package-lock.json and composer.lock to match, without moving
 *      any version: packages the kit removed leave the locks, and nothing
 *      else changes (needs npm and composer; --skip-lock leaves them as
 *      copied). A `frontend` gets a package-lock.json of its own, made from
 *      the monorepo's, with the versions its workspace has there. Every npm
 *      lockfile then has to be fit to release: no linked or `file:` package,
 *      and an `integrity` hash for every package downloaded from a registry.
 *
 * Paths a kit.json writes to (`copy[].to`, `inline[].to`) and its `readme`
 * have to be relative, with no `..` and nothing under `.git/`.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const repositoryRoot = path.resolve(import.meta.dirname, '..');

// Never part of any kit: the kits' manifests and frontends (a kit copies its
// own), the shared packages (a kit inlines what it uses), the export tooling
// in bin/ and the monorepo's CI.
const MONOREPO_ONLY = ['kits/', 'packages/', 'bin/', '.github/'];

// The marker, as its own token in a comment: after //, #, /*, <!-- or the *
// that starts a line inside a block comment, and followed by whitespace, the
// end of the line or the comment's close. ":start" and ":end" mark a block.
const MARKER =
    /(?:\/\/|#|\/\*|<!--|^\s*\*)\s*@monorepo-only(:start|:end)?(?=\s|$|-->|\*\/)/;

// The tag itself, wherever it is: what's left of it after the export
// stripped what it recognised is a tag it didn't.
const TAG = '@monorepo-only';

export class ExportError extends Error {}

function fail(message) {
    throw new ExportError(message);
}

export function listKits(root = repositoryRoot) {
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

/**
 * Refuses a kit.json path that could reach outside the export or the
 * repository: absolute (POSIX, Windows or UNC), with a `..` segment, or in
 * `.git`. A trailing slash (a directory) is fine.
 */
export function checkRelativePath(value, label) {
    if (typeof value !== 'string' || value === '') {
        fail(`${label} has to be a path`);
    }

    if (/^[\\/]|^[a-z]:/i.test(value)) {
        fail(`${label} has to be relative, not ${value}`);
    }

    const segments = value.split(/[\\/]/);

    if (segments.includes('..')) {
        fail(`${label} can't have a .. in it: ${value}`);
    }

    if (segments.some((segment) => segment.toLowerCase() === '.git')) {
        fail(`${label} can't be in .git: ${value}`);
    }

    return value;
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
 * Drops what only makes sense in the monorepo: a line whose comment holds
 * the marker, and everything from a line whose comment holds the marker
 * followed by ":start" through the one with ":end", both included.
 */
export function stripMonorepoOnly(text, file = 'file') {
    if (!text.includes('@monorepo-only')) {
        return text;
    }

    const out = [];
    let inBlock = false;
    let closed = false;

    for (const line of text.split('\n')) {
        const marker = line.match(MARKER);

        if (marker?.[1] === ':start') {
            if (inBlock) {
                throw new ExportError(`${file}: nested monorepo-only block`);
            }

            inBlock = true;
        } else if (marker?.[1] === ':end') {
            if (!inBlock) {
                throw new ExportError(
                    `${file}: monorepo-only block ends without a start`,
                );
            }

            inBlock = false;
            closed = true;
        } else if (!inBlock && !marker) {
            // A block set apart by blank lines leaves one blank line, not two.
            if (!(closed && line.trim() === '' && out.at(-1)?.trim() === '')) {
                out.push(line);
            }

            closed = false;
        }
    }

    if (inBlock) {
        throw new ExportError(`${file}: unclosed monorepo-only block`);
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
 * Rewrites module specifiers in quotes or backticks, so static, dynamic and
 * template-literal imports and re-exports all move. A rule ending in a slash
 * rewrites every specifier starting with it; any other rule only the exact
 * specifier. The longest matching rule wins.
 */
export function rewriteImports(text, rules) {
    const sorted = Object.entries(rules).sort(
        ([a], [b]) => b.length - a.length,
    );

    return text.replace(/(['"`])([^'"`\s]+)\1/g, (match, quote, specifier) => {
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

function lstat(file) {
    try {
        return fs.lstatSync(file);
    } catch {
        return null;
    }
}

/** What git tracks, minus files deleted in the working tree. */
function trackedFiles(root) {
    const output = execFileSync('git', ['ls-files', '-z', '--cached'], {
        cwd: root,
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
    });

    return [...new Set(output.split('\0').filter(Boolean))]
        .filter((file) => lstat(path.join(root, file)) !== null)
        .sort();
}

/**
 * The tracked files with changes git hasn't committed, staged or not, as
 * `git status --porcelain` lists them. Untracked files don't count: they're
 * never exported.
 */
function uncommittedChanges(root) {
    return execFileSync(
        'git',
        ['status', '--porcelain', '--untracked-files=no'],
        { cwd: root, encoding: 'utf8' },
    )
        .split('\n')
        .filter(Boolean);
}

/**
 * Whether `workspace` is one of the monorepo's npm workspaces: a directory
 * with a package.json, matched by an entry of the root package.json's
 * `workspaces` (a path, or a directory followed by `/*`).
 */
function isWorkspace(root, workspace) {
    if (!fs.existsSync(path.join(root, workspace, 'package.json'))) {
        return false;
    }

    const patterns = readJson(path.join(root, 'package.json')).workspaces ?? [];

    return (
        Array.isArray(patterns) ? patterns : (patterns.packages ?? [])
    ).some((pattern) =>
        pattern.endsWith('/*')
            ? path.posix.dirname(workspace) === pattern.slice(0, -2)
            : workspace === pattern,
    );
}

/** `file` in `out`, refusing anything that would land outside it. */
function inside(out, file) {
    const target = path.resolve(out, file);

    if (!target.startsWith(out + path.sep)) {
        fail(`${file} would be written outside the export`);
    }

    return target;
}

function copyFile(from, to) {
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.rmSync(to, { force: true });

    const stat = fs.lstatSync(from);

    if (stat.isSymbolicLink()) {
        fs.symlinkSync(fs.readlinkSync(from), to);

        return;
    }

    fs.copyFileSync(from, to);
    fs.chmodSync(to, stat.mode);
}

/**
 * Whether `dir` holds an earlier export, so --force may empty it: its
 * composer.json carries one of the kits' package names.
 */
function looksLikeExport(dir, root) {
    try {
        const name = readJson(path.join(dir, 'composer.json')).name;

        return listKits(root).some(
            (kit) =>
                readJson(path.join(root, 'kits', kit, 'kit.json')).composer
                    ?.name === name,
        );
    } catch {
        return false;
    }
}

function run(command, args, cwd, log = console.log) {
    log(`  $ ${command} ${args.join(' ')}`);
    execFileSync(command, args, { cwd, stdio: 'inherit' });
}

/**
 * Lists the files whose path, contents or symlink target still contains
 * any of `names`, with the name. A binary file is searched for each name's
 * UTF-8 bytes, so a name in an image's or font's metadata counts too.
 */
function findLeftovers(out, files, names) {
    const leftovers = [];

    for (const file of files) {
        for (const name of names) {
            if (file.includes(name)) {
                leftovers.push(`${file} (${name}, in its path)`);
            }
        }

        const target = path.join(out, file);
        const stat = lstat(target);

        if (stat?.isSymbolicLink()) {
            const link = fs.readlinkSync(target);

            for (const name of names) {
                if (link.includes(name)) {
                    leftovers.push(
                        `${file} (${name}, in its symlink's target)`,
                    );
                }
            }

            continue;
        }

        if (stat?.isFile() !== true) {
            continue;
        }

        const buffer = fs.readFileSync(target);

        for (const name of names) {
            if (buffer.includes(Buffer.from(name, 'utf8'))) {
                leftovers.push(`${file} (${name})`);
            }
        }
    }

    return leftovers;
}

/**
 * The symlinks among `files`, each with whether it stays inside `out` and
 * whether it points at anything at all. Inside means relative, and
 * resolving, as the file system does, to a path under `out`: through any
 * other symlinks on the way, which a lexical path.resolve() would skip, as
 * in `leak -> up/../../etc/hostname` with `up -> ../..`. An absolute target
 * never stays inside, since the export is unpacked somewhere else. A
 * dangling one points at nothing in the export, such as an excluded file.
 */
function symlinksIn(out, files) {
    const links = [];
    const realOut = fs.realpathSync.native(out);

    for (const file of files) {
        const target = path.join(out, file);

        if (lstat(target)?.isSymbolicLink() !== true) {
            continue;
        }

        const link = fs.readlinkSync(target);
        /** @type {string | null} */
        let resolved = null;

        try {
            resolved = fs.realpathSync.native(target);
        } catch {
            // Dangling, or a loop.
        }

        const lexicallyInside =
            !path.isAbsolute(link) &&
            path.resolve(path.dirname(target), link).startsWith(out + path.sep);

        links.push({
            file,
            link,
            dangling: lexicallyInside && resolved === null,
            inside:
                lexicallyInside &&
                resolved !== null &&
                resolved.startsWith(realOut + path.sep),
        });
    }

    return links;
}

/**
 * What keeps an npm lockfile from being released as it is: a package that's
 * a link or a `file:` path (a local checkout, or a workspace), one
 * downloaded from a registry without the `integrity` hash npm checks it
 * against, or one from git (`git+https:`, `git+ssh:`, `git:`), which npm
 * locks to a commit but keeps no integrity for either. Packages bundled
 * inside another (`inBundle`) come with it.
 */
export function unreleasableLockEntries(lock) {
    const problems = [];

    for (const [key, entry] of Object.entries(lock.packages ?? {})) {
        if (key === '' || entry.inBundle) {
            continue;
        }

        const resolved =
            typeof entry.resolved === 'string' ? entry.resolved : '';
        const version = typeof entry.version === 'string' ? entry.version : '';

        if (entry.link) {
            problems.push(`${key} (a link to ${resolved || 'a local path'})`);
        } else if (
            resolved.startsWith('file:') ||
            version.startsWith('file:')
        ) {
            problems.push(`${key} (a local file: package)`);
        } else if (/^https?:/i.test(resolved)) {
            if (typeof entry.integrity !== 'string' || entry.integrity === '') {
                problems.push(`${key} (no integrity for ${resolved})`);
            }
        } else if (/^git\+|^git:/i.test(resolved)) {
            problems.push(`${key} (a git dependency, ${resolved})`);
        } else if (resolved !== '') {
            problems.push(`${key} (resolved to a local path, ${resolved})`);
        } else if (key.startsWith('node_modules/')) {
            problems.push(`${key} (not resolved from anywhere)`);
        }
    }

    // The dependencies of lockfile v1, which npm 7+ still writes alongside.
    const walk = (dependencies, prefix) => {
        for (const [name, entry] of Object.entries(dependencies ?? {})) {
            const version =
                typeof entry.version === 'string' ? entry.version : '';

            if (version.startsWith('file:') || version.startsWith('link:')) {
                problems.push(`${prefix}${name} (a local ${version})`);
            } else if (/^git\+|^git:/i.test(version)) {
                problems.push(
                    `${prefix}${name} (a git dependency, ${version})`,
                );
            }

            walk(entry.dependencies, `${prefix}${name} > `);
        }
    };

    walk(lock.dependencies, '');

    return problems;
}

/**
 * A lockfile for one workspace of the monorepo as a project of its own,
 * from the monorepo's: what's installed for the workspace itself (under
 * `<workspace>/node_modules`) and for the packages inlined into it, over
 * what's hoisted to the root, at the same paths it would have on its own.
 * Workspace links are left out. `npm install --package-lock-only` then
 * drops what the project doesn't use and fills in its root entry, without
 * moving a version.
 */
export function workspaceLock(lock, workspaces) {
    const packages = { '': {} };
    const nested = workspaces.map((workspace) => `${workspace}/node_modules/`);

    for (const [key, entry] of Object.entries(lock.packages ?? {})) {
        if (key.startsWith('node_modules/') && !entry.link) {
            packages[key] = entry;
        }
    }

    // The workspace's own come last, so they win over what's hoisted.
    for (const prefix of nested.toReversed()) {
        for (const [key, entry] of Object.entries(lock.packages ?? {})) {
            if (key.startsWith(prefix) && !entry.link) {
                packages[`node_modules/${key.slice(prefix.length)}`] = entry;
            }
        }
    }

    return {
        name: lock.name,
        lockfileVersion: lock.lockfileVersion ?? 3,
        requires: true,
        packages,
    };
}

/**
 * A headless kit's frontend gets a package-lock.json of its own: the
 * workspaces' part of the monorepo's lock (workspaceLock()), which npm then
 * trims to what the frontend's package.json uses, filling in its root
 * entry, without moving a version.
 */
export function lockFrontend({ root, frontendDir, workspaces, log }) {
    writeJson(
        path.join(frontendDir, 'package-lock.json'),
        workspaceLock(
            readJson(path.join(root, 'package-lock.json')),
            workspaces,
        ),
    );
    run(
        'npm',
        [
            'install',
            '--package-lock-only',
            '--ignore-scripts',
            '--no-audit',
            '--no-fund',
        ],
        frontendDir,
        log,
    );
}

export function exportKit({
    root = repositoryRoot,
    kit: kitName,
    out: outArg,
    force = false,
    skipLock = false,
    allowDirty = false,
    log = console.log,
}) {
    const manifestPath = path.join(root, 'kits', kitName, 'kit.json');

    if (!/^[a-z0-9-]+$/.test(kitName) || !fs.existsSync(manifestPath)) {
        fail(`no kit called "${kitName}" (kits/${kitName}/kit.json)`);
    }

    const kit = {
        exclude: [],
        forbid: [],
        copy: [],
        inline: [],
        composer: {},
        package: {},
        env: {},
        frontend: null,
        ...readJson(manifestPath),
    };
    const { frontend } = kit;

    if (
        frontend !== null &&
        (typeof frontend.dir !== 'string' ||
            !/^[a-z0-9][a-z0-9._-]*\/$/i.test(frontend.dir) ||
            typeof frontend.workspace !== 'string')
    ) {
        fail(
            'frontend needs a `dir` (one directory, with a trailing /) and ' +
                'the `workspace` it comes from',
        );
    }

    if (frontend !== null && !isWorkspace(root, frontend.workspace)) {
        fail(
            `frontend: ${frontend.workspace} isn't one of the monorepo's ` +
                "workspaces (a directory with a package.json that the root's " +
                '`workspaces` lists)',
        );
    }

    // The npm packages the export has: the app at the root, and a headless
    // kit's frontend in its directory, each with its own package.json and
    // lockfile. A file belongs to the one whose directory it's in.
    const apps = frontend ? ['', frontend.dir] : [''];
    const appOf = (file) =>
        frontend && file.startsWith(frontend.dir) ? frontend.dir : '';

    if (kit.name !== kitName) {
        fail(`kits/${kitName}/kit.json says its name is "${kit.name}"`);
    }

    for (const [index, entry] of kit.copy.entries()) {
        checkRelativePath(entry.to, `copy[${index}].to`);
    }

    for (const [index, entry] of kit.inline.entries()) {
        checkRelativePath(entry.to, `inline[${index}].to`);
    }

    if (kit.readme !== undefined) {
        checkRelativePath(kit.readme, 'readme');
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
        if (!force) {
            fail(`${out} is not empty (--force empties an earlier export)`);
        }

        if (!looksLikeExport(out, root)) {
            fail(
                `${out} doesn't look like an earlier export (no composer.json ` +
                    "with a kit's name), so --force leaves it alone",
            );
        }

        fs.rmSync(out, { recursive: true, force: true });
    }

    const changes = allowDirty ? [] : uncommittedChanges(root);

    if (changes.length > 0) {
        fail(
            'these tracked files have uncommitted changes, which the export ' +
                'would ship (such as a Keyring checkout linked for local ' +
                'work), so commit or stash them, export a clean worktree, or ' +
                `pass --allow-dirty:\n  ${changes.join('\n  ')}`,
        );
    }

    fs.mkdirSync(out, { recursive: true });

    log(`Exporting ${kit.name} to ${out}`);

    // 1. The app itself.
    const files = trackedFiles(root);
    const skip = [...MONOREPO_ONLY, ...kit.exclude];
    const written = new Set();

    for (const file of files) {
        if (!skip.some((entry) => matches(file, entry))) {
            copyFile(path.join(root, file), path.join(out, file));
            written.add(file);
        }
    }

    // 2. Workspace packages, inlined.
    const packagesDir = path.join(root, 'packages');
    const workspaceNames = fs.existsSync(packagesDir)
        ? fs
              .readdirSync(packagesDir)
              .filter((dir) =>
                  fs.existsSync(path.join(packagesDir, dir, 'package.json')),
              )
              .map(
                  (dir) =>
                      readJson(path.join(packagesDir, dir, 'package.json'))
                          .name,
              )
        : [];

    const importRules = Object.fromEntries(apps.map((app) => [app, {}]));
    // Inlined files the formatter leaves alone, as the monorepo's does
    // (shadcn's primitives), even when their imports change.
    const unformatted = new Set();
    const inlinedDependencies = Object.fromEntries(
        apps.map((app) => [app, {}]),
    );
    const inlinedWorkspaces = [];

    for (const entry of kit.inline) {
        const sources = files.filter(
            (file) =>
                matches(file, entry.from) &&
                !(entry.exclude ?? []).some((skipped) =>
                    matches(file, skipped),
                ),
        );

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

            copyFile(path.join(root, file), inside(out, target));
            written.add(target);

            if (
                (entry.unformatted ?? []).some((skipped) =>
                    matches(file, skipped),
                )
            ) {
                unformatted.add(target);
            }
        }

        // Its imports are rewritten, and its dependencies added, in the
        // package it's inlined into.
        const app = appOf(entry.to);

        Object.assign(importRules[app], entry.imports ?? {});

        const packageDir = path.join(
            packagesDir,
            path.relative('packages', entry.from).split(path.sep)[0],
        );
        const manifest = readJson(path.join(packageDir, 'package.json'));

        if (manifest.name !== entry.package) {
            fail(
                `inline: ${entry.from} belongs to ${manifest.name}, not ${entry.package}`,
            );
        }

        Object.assign(inlinedDependencies[app], manifest.dependencies ?? {});

        if (app !== '') {
            inlinedWorkspaces.push(path.relative(root, packageDir));
        }
    }

    // 3. The kit's own files, over the top.
    for (const entry of kit.copy) {
        const sources = files.filter(
            (file) =>
                matches(file, entry.from) &&
                path.basename(file) !== 'kit.json' &&
                !(entry.exclude ?? []).some((skipped) =>
                    matches(file, skipped),
                ),
        );

        if (sources.length === 0) {
            fail(`copy: nothing tracked at ${entry.from}`);
        }

        for (const file of sources) {
            const target = entry.from.endsWith('/')
                ? entry.to + file.slice(entry.from.length)
                : entry.to;

            copyFile(path.join(root, file), inside(out, target));
            written.add(target);
        }
    }

    // 4. Imports of inlined packages, and monorepo-only text.
    const rewritten = [];

    for (const file of written) {
        const target = path.join(out, file);

        if (lstat(target)?.isFile() !== true) {
            continue;
        }

        const buffer = fs.readFileSync(target);

        if (!isText(buffer)) {
            continue;
        }

        const original = buffer.toString('utf8');
        let text = stripMonorepoOnly(original, file);

        if (/\.(c|m)?(j|t)sx?$|\.vue$|\.css$/.test(file)) {
            text = rewriteImports(text, importRules[appOf(file)]);

            // A line taken out or a path made longer or shorter can change
            // how the code around it wraps.
            if (text !== original && !unformatted.has(file)) {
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

    for (const app of apps) {
        const packagePath = path.join(out, app, 'package.json');

        if (!fs.existsSync(packagePath)) {
            fail(`${app}package.json: the export has none`);
        }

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

        pkg.dependencies ??= {};

        for (const [name, range] of Object.entries(inlinedDependencies[app])) {
            if (!pkg.dependencies[name] && !pkg.devDependencies?.[name]) {
                pkg.dependencies[name] = range;
            }
        }

        pkg.dependencies = Object.fromEntries(
            Object.entries(pkg.dependencies).sort(([a], [b]) =>
                a.localeCompare(b),
            ),
        );

        writeJson(
            packagePath,
            mergePatch(
                pkg,
                app === '' ? kit.package : (frontend.package ?? {}),
            ),
        );
    }

    const envPath = path.join(out, '.env.example');

    if (Object.keys(kit.env).length > 0) {
        fs.writeFileSync(
            envPath,
            applyEnv(fs.readFileSync(envPath, 'utf8'), kit.env),
        );
    }

    // 6. The README.
    if (kit.readme) {
        // The kit's README is also its page in the monorepo, so it can
        // have monorepo-only sections too.
        const intro = stripMonorepoOnly(
            fs.readFileSync(path.join(root, kit.readme), 'utf8'),
            kit.readme,
        ).trimEnd();
        const readmePath = path.join(out, 'README.md');
        const body = fs.existsSync(readmePath)
            ? fs.readFileSync(readmePath, 'utf8').trimStart()
            : '';

        fs.writeFileSync(readmePath, `${intro}\n\n${body}`.trimEnd() + '\n');
        written.add('README.md');
    }

    // 7. Nothing may still name a workspace package, in any form: quoted,
    // in a template literal, in an unquoted CSS url(), or in prose. Nor may
    // anything mention what the kit forbids, in its text or its path: what
    // it excluded, which whatever still reaches for would break without.
    //
    // Only the lockfiles step 8 rewrites wait until then: until npm and
    // composer have trimmed them, they still list what the kit removed.
    const lockfiles = [
        'composer.lock',
        ...apps.map((app) => `${app}package-lock.json`),
    ];
    const exported = [...written].filter((file) => !lockfiles.includes(file));
    const leftovers = findLeftovers(out, exported, workspaceNames);

    if (leftovers.length > 0) {
        fail(
            'these files still name workspace packages, so add an inline ' +
                `entry or import rule for them:\n  ${leftovers.join('\n  ')}`,
        );
    }

    const forbidden = findLeftovers(out, exported, kit.forbid);

    if (forbidden.length > 0) {
        fail(
            "these files still mention what the kit's forbid list leaves " +
                'out, so tag those lines @monorepo-only or exclude the ' +
                `files:\n  ${forbidden.join('\n  ')}`,
        );
    }

    // A tag in a comment stripMonorepoOnly doesn't recognise (Blade's
    // {{-- --}}, an ini file's ;, SQL's --) keeps its line, monorepo-only
    // text and all, so any tag still there stops the export.
    const tagged = findLeftovers(out, [...written], [TAG]).filter(
        (leftover) => !leftover.endsWith('in its path)'),
    );

    if (tagged.length > 0) {
        fail(
            `these files still have ${TAG} in them, in a comment the export ` +
                "doesn't recognise (only //, #, /*, <!-- and a block " +
                "comment's *), so its text would ship: move the tag into " +
                `one of those, or exclude the files:\n  ${tagged.join('\n  ')}`,
        );
    }

    // Symlinks are copied as they are: each has to point at a file in the
    // export, never at something outside it, wherever it's unpacked.
    const symlinks = symlinksIn(out, [...written]);
    const dangling = symlinks.filter((symlink) => symlink.dangling);
    const outside = symlinks.filter(
        (symlink) => !symlink.dangling && !symlink.inside,
    );

    if (dangling.length > 0) {
        fail(
            'these symlinks point at nothing in the export (excluded, or not there at all):\n  ' +
                dangling
                    .map((symlink) => `${symlink.file} -> ${symlink.link}`)
                    .join('\n  '),
        );
    }

    if (outside.length > 0) {
        fail(
            'these symlinks point outside the export:\n  ' +
                outside
                    .map((symlink) => `${symlink.file} -> ${symlink.link}`)
                    .join('\n  '),
        );
    }

    for (const symlink of symlinks) {
        log(`  symlink: ${symlink.file} -> ${symlink.link}`);
    }

    for (const file of written) {
        const target = path.join(out, file);

        if (
            lstat(target)?.isFile() &&
            !lockfiles.includes(file) &&
            fs.readFileSync(target).includes('packages/')
        ) {
            log(
                `  warning: ${file} mentions packages/, which the export doesn't have`,
            );
        }
    }

    // 8. Lockfiles to match.
    if (!skipLock) {
        log('Updating the lockfiles');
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

        // A headless kit's frontend: its workspace's part of the monorepo's
        // lock, as a lock of its own.
        if (frontend) {
            lockFrontend({
                root,
                frontendDir: path.join(out, frontend.dir),
                workspaces: [frontend.workspace, ...inlinedWorkspaces],
                log,
            });
        }

        const npmLockfiles = apps.map((app) => `${app}package-lock.json`);
        const lockLeftovers = findLeftovers(out, npmLockfiles, workspaceNames);

        if (lockLeftovers.length > 0) {
            fail(`these lockfiles still link ${lockLeftovers.join(', ')}`);
        }

        // What a starter's `npm ci` installs: from the registry, each
        // package checked against its hash, never a local checkout.
        for (const lockfile of npmLockfiles) {
            const problems = unreleasableLockEntries(
                readJson(path.join(out, lockfile)),
            );

            if (problems.length > 0) {
                fail(
                    `${lockfile} can't be released: every package has to come ` +
                        'from a registry with its integrity hash (run npm ' +
                        'install against the published packages, with no ' +
                        `local links, and commit the lock):\n  ${problems.join('\n  ')}`,
                );
            }
        }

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

    log(`Done: ${out}`);

    return out;
}

function main() {
    const args = process.argv.slice(2);
    const flags = new Set(args.filter((arg) => arg.startsWith('--')));
    const [kit, out] = args.filter((arg) => !arg.startsWith('--'));
    const usage =
        'Usage: node bin/export-kit.mjs <kit> <outdir> [--force] [--skip-lock] [--allow-dirty]\n\n' +
        `Kits: ${listKits().join(', ') || '(none)'}`;

    const unknown = [...flags].filter(
        (flag) => !['--force', '--skip-lock', '--allow-dirty'].includes(flag),
    );

    if (unknown.length > 0 || !kit || !out) {
        if (unknown.length > 0) {
            console.error(`export-kit: unknown option ${unknown[0]}\n`);
        }

        console.error(usage);
        process.exit(1);
    }

    try {
        exportKit({
            kit,
            out,
            force: flags.has('--force'),
            skipLock: flags.has('--skip-lock'),
            allowDirty: flags.has('--allow-dirty'),
        });
    } catch (error) {
        if (error instanceof ExportError) {
            console.error(`export-kit: ${error.message}`);
            process.exit(1);
        }

        throw error;
    }
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
    main();
}
