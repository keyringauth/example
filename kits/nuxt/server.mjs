/**
 * The production server: `npm run build`, then `npm start`. It's Nuxt's
 * own (.output/server/index.mjs), which serves the built assets and hands
 * everything else to the app, whose server middleware passes /backend/*,
 * /.well-known/passkey-endpoints and the emails' images on to Laravel
 * (server/middleware/backend.ts).
 *
 * HOST and PORT say where it listens: localhost:3000 by default, where
 * Nitro's own default is every interface (server/plugins/settings.ts keeps
 * to localhost too, for a build started without this file). LARAVEL_URL
 * and FRONTEND_URL are required in any build (see the README). Keep it on the same host as Laravel, which
 * trusts the forwarded headers it sets from loopback only.
 */
process.env.NODE_ENV ??= 'production';
process.env.HOST ||= 'localhost';
process.env.PORT ||= '3000';

await import('./.output/server/index.mjs');
