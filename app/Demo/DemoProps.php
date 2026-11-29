<?php

namespace App\Demo;

use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Database\Seeders\Demo\DemoSeeder;
use Illuminate\Http\Request;
use Keyring\Devices\HeaderLocator;
use Keyring\Devices\NullLocator;
use PragmaRX\Google2FA\Google2FA;

/**
 * The props the demo adds to the app's pages. Each is one line in the
 * controller or middleware that renders the page, tagged @monorepo-only, so
 * an exported kit has the pages without them.
 */
class DemoProps
{
    /**
     * The welcome page's demo accounts (WelcomeController): the two seeded
     * accounts to sign in with. The two-factor account's secret comes as a
     * QR code too, so an authenticator app can scan it instead of having it
     * typed in.
     *
     * @return array<string, string>
     */
    public static function accounts(): array
    {
        $url = app(Google2FA::class)->getQRCodeUrl(config('app.name'), '2fa@keyring.test', DemoSeeder::TOTP_SECRET);
        $svg = new Writer(new ImageRenderer(new RendererStyle(144, 0), new SvgImageBackEnd))->writeString($url);

        return [
            'password' => 'password',
            'totpSecret' => DemoSeeder::TOTP_SECRET,
            'recoveryCode' => DemoSeeder::RECOVERY_CODES[0],
            // Without the XML declaration, to go straight into the page.
            'totpQr' => trim(substr($svg, strpos($svg, "\n") + 1)),
        ];
    }

    /**
     * The dashboard's "things to try" cards (DashboardController). A few
     * depend on how the app was started, so the cards say which settings
     * are on.
     *
     * @return array<string, mixed>
     */
    public static function settings(): array
    {
        return [
            'locator' => match (config('keyring.devices.locator')) {
                NullLocator::class => null,
                HeaderLocator::class => 'cloudflare',
                DemoLocator::class => 'demo',
                default => 'other',
            },
            // Sign ins are only checked with BREACHED_PASSWORD_CHECK=true.
            // New passwords are also checked by Keyring's default (null)
            // in production.
            'breachCheck' => [
                'signIns' => config('keyring.passwords.uncompromised') === true,
                'newPasswords' => config('keyring.passwords.uncompromised') ?? app()->isProduction(),
            ],
            // The /emails previews only exist while running locally.
            'emailPreviews' => app()->isLocal(),
        ];
    }

    /**
     * The login page's "Pretend to be in" picker, shared with every page
     * (HandleInertiaRequests), only with the demo locator
     * (KEYRING_LOCATOR=demo).
     *
     * @return array{current: string, places: array<string, array{city: string, country: string}>}|null
     */
    public static function location(Request $request): ?array
    {
        return DemoLocator::enabled() ? [
            'current' => DemoLocator::current($request),
            'places' => array_map(fn (array $place) => [
                'city' => $place['city'],
                'country' => $place['country'],
            ], DemoLocator::PLACES),
        ] : null;
    }
}
