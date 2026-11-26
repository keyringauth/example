import { expect, type Page, test } from '@playwright/test';
import {
    ageVerifications,
    createUser,
    sentToLogin,
    signInWithTwoFactors,
    type TestUser,
} from './helpers';

/**
 * Sign in and reach Settings the way a person does: one full page load (the
 * login page), then only in-app links. The browser keeps the login page's
 * referrer policy for all of them, so these cover Keyring's choice of policy:
 * the app still gets a Referer, and a failed form comes back to its own page
 * instead of landing on the dashboard by way of /login.
 */
async function signInAndOpenSettings(page: Page, user: TestUser) {
    await signInWithTwoFactors(page, user);

    await page.getByRole('button', { name: user.name }).click();
    await page.getByRole('menuitem', { name: 'Settings' }).click();
    await expect(page).toHaveURL(/\/settings\/profile/);
}

test('a refused name stays on the profile page', async ({ page }) => {
    const user = createUser({ twoFactor: true });
    await signInAndOpenSettings(page, user);

    await page.getByLabel('Name').fill('x'.repeat(300));
    await page.getByRole('button', { name: 'Save' }).click();

    await expect(page.getByText(/must not be greater than 255/)).toBeVisible();
    await expect(page).toHaveURL(/\/settings\/profile/);
});

test('a wrong current password stays on the security page', async ({
    page,
}) => {
    const user = createUser({ twoFactor: true });
    await signInAndOpenSettings(page, user);

    await page.getByRole('link', { name: 'Security' }).click();
    await expect(page).toHaveURL(/\/settings\/security/);

    // The form opens from the password's row among the sign-in methods.
    await page.getByRole('button', { name: 'Change', exact: true }).click();
    await page.getByLabel('Current password').fill('not the password');
    await page
        .getByLabel('New password', { exact: true })
        .fill('a new passphrase long enough');
    await page
        .getByLabel('Confirm new password')
        .fill('a new passphrase long enough');
    await page.getByRole('button', { name: 'Save' }).click();

    await expect(page.getByText(/password is incorrect/i)).toBeVisible();
    await expect(page).toHaveURL(/\/settings\/security/);
});

test('starts an email change, and cancels it', async ({ page }) => {
    const user = createUser({ twoFactor: true });
    await signInAndOpenSettings(page, user);

    await page.getByLabel('New email address').fill(`new-${user.email}`);
    await page.getByRole('button', { name: 'Send confirmation' }).click();
    await expect(page.getByText(`Changing to new-${user.email}`)).toBeVisible();

    await page.getByRole('button', { name: 'Cancel the change' }).click();
    await expect(
        page.getByText('The email change was cancelled.'),
    ).toBeVisible();
    await expect(page.getByLabel('New email address')).toBeVisible();
    await expect(page).toHaveURL(/\/settings\/profile/);
});

/**
 * Deleting the account needs a verification from the last 15 minutes. An
 * hour after signing in, it asks for one first (a 423), and comes back to
 * the profile page to delete.
 */
test('deletes the account, once it has confirmed it is them', async ({
    page,
}) => {
    const user = createUser({ twoFactor: true });
    await signInAndOpenSettings(page, user);
    ageVerifications(user);

    async function deleteAccount() {
        await page.getByRole('button', { name: 'Delete account' }).click();
        await page
            .getByRole('dialog')
            .getByRole('button', { name: 'Delete account' })
            .click();
    }

    await deleteAccount();

    await expect(page).toHaveURL(/\/confirm/);
    await page.getByRole('button', { name: 'Try another way' }).click();
    await page.getByRole('button', { name: /Recovery codes/ }).click();
    await page.getByLabel('Recovery code').fill(user.recoveryCodes[0]);
    await page.getByRole('button', { name: 'Verify' }).click();
    // A recovery code isn't the strongest proof, so the password too.
    await page.getByLabel('Password', { exact: true }).fill(user.password);
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(page).toHaveURL(/\/settings\/profile/);
    await deleteAccount();

    await expect(page).toHaveURL(/\/$/);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(sentToLogin);
});
