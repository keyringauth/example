<?php

declare(strict_types=1);

namespace App\Providers;

use App\Actions\Keyring\CreateNewUser;
use App\Actions\Keyring\ResetUserPassword;
use App\Actions\Keyring\UpdateUserPassword;
use App\Actions\Keyring\ValidateEmailChange;
use App\Http\Middleware\RequirePasswordChange;
use App\Http\Responses\PageResponse;
use App\Notifications\Keyring as Notifications;
use App\Support\Frontend;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Contracts\Foundation\Application;
use Illuminate\Contracts\Http\Kernel;
use Illuminate\Support\ServiceProvider;
use Keyring\Facades\Keyring;
use Keyring\Factors\EmailCode; // @monorepo-only
use Keyring\Factors\Password;
use Keyring\Factors\RecoveryCodes;
use Keyring\Factors\Totp;
use Keyring\Factors\WebAuthn;
use Keyring\Http\Middleware\RequirePasswordChange as KeyringRequirePasswordChange;
use Keyring\Login\Requirement;
use Keyring\Notifications\CloneSuspected;
use Keyring\Notifications\SecurityNotice;
use Keyring\Risk\Signals\BreachedPassword;
use Keyring\Risk\Signals\ImpossibleTravel;
use Keyring\Risk\Signals\InactiveAccount;
use Keyring\Risk\Signals\NewCountry;
use Keyring\Risk\Signals\NewDevice;
use Keyring\Risk\Signals\RecentlyChangedRecovery;
use Keyring\Risk\Signals\RepeatedFactorFailures;
use Keyring\Risk\Signals\SessionFingerprintChanged;
use Keyring\Risk\Signals\SuccessAfterFailures;

class KeyringServiceProvider extends ServiceProvider
{
    /**
     * Keyring's pages, which a headless frontend builds itself.
     */
    public const array PAGES = [
        'login', 'register', 'forgot-password', 'reset-password', 'verify-email',
        'email-verification', 'email-change', 'device-report', 'challenge', 'confirm',
    ];

    public function register(): void
    {
        // GET /api/me gets past a password hold, like the page it holds the
        // user on (see the class).
        $this->app->bind(KeyringRequirePasswordChange::class, RequirePasswordChange::class);
    }

    public function boot(): void
    {
        // Every way people can sign in.
        Keyring::factors([
            Password::class,
            WebAuthn::passkeys(),
            $this->securityKeys(),
            // A code only works during its own 30 seconds, which is what
            // OWASP ASVS 6.5.5 asks. Keyring's default also takes the code
            // before and the one after, for a phone whose clock is off.
            fn (Application $app) => $app->make(Totp::class, ['window' => 0]),
            // Off: an emailed code is a step at sign in, not a second factor,
            // since whoever reads the inbox can reset the password too. A
            // password and a code is still AAL1, and doesn't count as having
            // a second factor. Uncomment it to offer one anyway.
            // \Keyring\Factors\EmailCode::asExtraStep(),
            EmailCode::asExtraStep(), // @monorepo-only (The demo turns it on, to show what it is.)
            RecoveryCodes::class,
        ]);

        // Two factors once someone has set one up, and a passkey or security
        // key whenever they have one.
        Keyring::require(Requirement::aal2()->ifEnrolled()->noDowngrade());

        // Everyone needs a second factor: until they've set one up, every page
        // sends them to the "enrollment_url" in config/keyring.php.
        $this->app->make(Kernel::class)->appendMiddlewareToGroup('web', 'keyring.enrolled');

        // The account changes are this app's code, in app/Actions/Keyring.
        Keyring::createUsersUsing(CreateNewUser::class);
        Keyring::resetUserPasswordsUsing(ResetUserPassword::class);
        Keyring::updateUserPasswordsUsing(UpdateUserPassword::class);
        Keyring::validateEmailChangesUsing(ValidateEmailChange::class);

        // Keyring sends its own security notices. This app only gives them
        // its look: every one is the one view, emails.keyring.notice, with a
        // tone, icon and details per notice from NoticeMail.
        // @monorepo-only (The view is built with Maizzle from resources/emails/keyring/notice.vue.)
        SecurityNotice::toMailUsing(Notifications\NoticeMail::build(...));

        // Laravel's own verification and password reset emails, which
        // Keyring sends during registration and resets, in the same look.
        VerifyEmail::toMailUsing(Notifications\LaravelMail::verifyEmail(...));
        ResetPassword::toMailUsing(Notifications\LaravelMail::resetPassword(...));

        // The five emails a flow needs each have a shape of their own, so
        // they're this app's classes, in app/Notifications/Keyring, with a
        // template each. The suspected clone is the one notice Keyring
        // leaves off until it's asked for. This app sends it.
        Keyring::notifications([
            'verification_code' => Notifications\VerificationCode::class,
            'confirm_email_change' => Notifications\ConfirmEmailChange::class,
            'email_change_notice' => Notifications\EmailChangeNotice::class,
            'email_address_in_use' => Notifications\EmailAddressInUse::class,
            'already_registered' => Notifications\AlreadyRegistered::class,
            'clone_suspected' => CloneSuspected::class,
        ]);

        // What makes a sign in or a session look wrong. Keyring's own
        // response does the rest: a second factor at 30 (medium), an email
        // to the owner from 60 (high), and a refused sign in at 90
        // (critical). A sign in after a long quiet period, or after several
        // failed attempts, emails the owner whatever it scores.
        //
        // The scores add up, so they're picked so that a stranger can't get
        // the real owner refused. The most the owner's own sign in can score
        // is a new device (15) in a new country (30) after 90 quiet days
        // (30), which is 75. The address changing this week (25) can't come
        // on top of the quiet days, since changing it takes a signed-in
        // session. Anyone who knows the email address can then add failed
        // attempts, so SuccessAfterFailures is cut from 30 to 10: 85, short
        // of 90. At 30 it would take that sign in to 105, and be refused.
        // RepeatedFactorFailures takes the password to raise, so it isn't
        // a stranger's to add, though the owner's own mistyped codes can
        // add it (and SuccessAfterFailures) to their next sign in. tests/Feature/RiskSignalsTest.php checks the
        // sums: check them again when changing a score or adding a signal.
        Keyring::risk()->signals([
            NewDevice::class,
            RepeatedFactorFailures::class,
            SessionFingerprintChanged::class,
            InactiveAccount::class,
            // Every enrolled user is asked for a second factor at every
            // sign in here anyway, so the score this gives up only mattered
            // for asking. The owner is still emailed about the failures.
            $this->app->make(SuccessAfterFailures::class, ['score' => 10]),
            // Email changes are on, and an address that changed this week
            // shouldn't be trusted on its own.
            RecentlyChangedRecovery::class,
            // These two stay quiet until there's a locator (KEYRING_LOCATOR,
            // see config/keyring.php), so they're always on. A new country
            // and impossible travel together add up to 90, which refuses
            // the sign in.
            // @monorepo-only (On the demo locator, sign in from London and then from Tokyo to see it.)
            NewCountry::class,
            ImpossibleTravel::class,
            // CredentialStuffing stays off: it scores failures on other
            // accounts from the same IP address, which a stranger on the
            // owner's office or mobile network can add, and the sums above
            // leave no room for its 40.
            //
            // BreachedPassword asks Have I Been Pwned at every password sign
            // in, so it's only on
            // with BREACHED_PASSWORD_CHECK=true, not with Keyring's default
            // (null), which only checks new passwords in production. A
            // password it finds holds the user on the security page until
            // they choose another, whatever it scores, so it scores nothing:
            // at Keyring's 40 it would take the owner's 75 past 90 on its
            // own once a stranger added failed attempts.
            ...config('keyring.passwords.uncompromised') === true
                ? [$this->app->make(BreachedPassword::class, ['score' => 0])]
                : [],
        ]);

        // Keyring's pages already match the starter kit's names (auth/login,
        // auth/challenge...). Step-up confirmation reuses the challenge page.
        //
        // A headless frontend builds them all itself, from each page's name
        // and props as JSON, and anything but JSON is a 404. That's what
        // 'pages' => false does (config/keyring.php) from the Keyring release
        // after 0.3, which this does until then: 0.3 has no such option.
        //
        // Emailed links open the frontend's pages, at Keyring's paths. On
        // one origin FRONTEND_URL is APP_URL, where they start anyway.
        if (Frontend::headless()) {
            foreach (self::PAGES as $page) {
                Keyring::page($page, fn (array $props) => new PageResponse($page, $props));
            }

            Keyring::linkRootUsing(fn () => config('app.frontend_url'));
        } else {
            Keyring::page('confirm', 'auth/challenge');
        }
    }

    /**
     * Any security key, as the app ships. With SECURITY_KEY_ATTESTATION set,
     * only keys whose maker vouches for them, and with SECURITY_KEY_MODELS
     * only those models (see config/security_keys.php). Passkeys are left
     * alone: the ones that sync have no attestation worth checking.
     */
    protected function securityKeys(): WebAuthn
    {
        $keys = WebAuthn::securityKeys();

        if (! config('security_keys.attestation')) {
            return $keys;
        }

        $models = config('security_keys.models');

        return $models === []
            ? $keys->requireAttestation()
            : $keys->requireAttestation()->allowOnly($models);
    }
}
