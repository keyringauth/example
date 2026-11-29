<?php

declare(strict_types=1);

namespace App\Notifications\Keyring;

use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Contracts\Auth\CanResetPassword;
use Illuminate\Notifications\Messages\MailMessage;
use LogicException;

/**
 * Laravel's own email verification and password reset emails, which Keyring
 * sends during registration and password resets, in this app's email
 * views so they match the rest. KeyringServiceProvider hands
 * these to VerifyEmail::toMailUsing() and ResetPassword::toMailUsing().
 *
 * Each keeps its link as the message's action too, as Laravel's own email
 * does, for code that reads it from there (the registration tests do).
 */
final class LaravelMail
{
    /**
     * Laravel has already built the signed link, from APP_URL as Keyring
     * asks it to.
     */
    public static function verifyEmail(object $notifiable, string $url): MailMessage
    {
        return (new MailMessage)->subject(__('Verify your email address'))->action(__('Verify email address'), $url)->view(['html' => 'emails.keyring.verify-email', 'text' => 'emails.keyring.text.verify-email'], [
            'url' => $url,
            'minutes' => (int) config('auth.verification.expire', 60),
        ]);
    }

    /**
     * Laravel only hands over the token, so the link is built the way its
     * own email does: with Keyring's callback, or the password.reset route.
     * That route's link starts at APP_URL, never at the host the request
     * that asked for the email came in on, which whoever sent it chose.
     */
    public static function resetPassword(CanResetPassword $notifiable, #[\SensitiveParameter] string $token): MailMessage
    {
        $url = ResetPassword::$createUrlCallback !== null
            ? (ResetPassword::$createUrlCallback)($notifiable, $token)
            : self::appUrl().route('password.reset', ['token' => $token, 'email' => $notifiable->getEmailForPasswordReset()], false);

        return (new MailMessage)->subject(__('Reset your password'))->action(__('Reset password'), $url)->view(['html' => 'emails.keyring.reset-password', 'text' => 'emails.keyring.text.reset-password'], [
            'url' => $url,
            'minutes' => (int) config('auth.passwords.'.config('auth.defaults.passwords').'.expire', 60),
        ]);
    }

    /**
     * APP_URL, without its trailing slash. An app without one has no
     * address to send anyone back to, so it's an error, not a guess.
     */
    private static function appUrl(): string
    {
        $url = rtrim((string) config('app.url'), '/');

        if (! is_string(parse_url($url, PHP_URL_HOST))) {
            throw new LogicException('APP_URL has to be set to build the password reset link.');
        }

        return $url;
    }
}
