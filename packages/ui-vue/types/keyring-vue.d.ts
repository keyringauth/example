/**
 * The shared components import Keyring's helpers from its Inertia entry,
 * `@keyringjs/keyring/vue`, which each app points at its own: for the Nuxt
 * kit, app/keyring/client.ts, which re-exports the headless entry. So this
 * package is checked against the headless entry's types too (tsconfig.json
 * maps that name here).
 */
export * from '@keyringjs/keyring/vue-headless';
