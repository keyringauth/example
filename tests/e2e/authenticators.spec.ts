import { expect, type Page, test } from '@playwright/test';
import {
    createUser,
    currentTotp,
    expectAskedForSecondFactor,
    signInWithPassword,
    signInWithTwoFactors,
    type TestUser,
} from './helpers';

/** The sign-in methods list, apart from the activity rows that name them. */
function methods(page: Page) {
    return page.getByRole('list', { name: 'Sign-in methods' });
}

async function signInAndManage(page: Page, user: TestUser): Promise<void> {
    await signInWithTwoFactors(page, user);

    await page.goto('/settings/security');
    await methods(page)
        .getByRole('listitem')
        .filter({ hasText: 'Authenticator app' })
        .getByRole('button', { name: 'Manage' })
        .click();
    await page.getByRole('menuitem', { name: 'Remove' }).click();
}

test('asks for the password before removing the last second factor', async ({
    page,
}) => {
    const user = createUser({
        twoFactor: true,
        password: 'a passphrase long enough alone',
    });
    await signInAndManage(page, user);

    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Remove your last second factor?');
    await dialog.getByLabel('Password').fill(user.password);
    await dialog.getByRole('button', { name: 'Remove' }).click();

    await expect(dialog).toBeHidden();
    // Recent activity lists the removal too, so only the methods count.
    await expect(
        methods(page)
            .getByRole('listitem')
            .filter({ hasText: 'Authenticator app' }),
    ).toHaveCount(0);
});

test('keeps the last second factor while the password is too short alone', async ({
    page,
}) => {
    const user = createUser({ twoFactor: true });
    await signInAndManage(page, user);

    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Password').fill(user.password);
    await dialog.getByRole('button', { name: 'Remove' }).click();

    await expect(page.getByText(/needs at least 15 characters/)).toBeVisible();
    await expect(dialog).toBeVisible();
});

test('adds an authenticator app, renames it, makes new recovery codes and changes the password', async ({
    page,
}) => {
    const user = createUser({ password: 'a passphrase long enough alone' });
    await signInWithPassword(page, user.email, user.password);
    await expectAskedForSecondFactor(page);

    // The QR code, and the secret under it, then a code from the app.
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Authenticator app' }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Add an authenticator app');
    await expect(dialog.locator('svg').first()).toBeVisible();
    const secret = (await dialog.locator('code').textContent())!.trim();
    await dialog
        .getByLabel('Code', { exact: true })
        .fill(await currentTotp(secret));
    await dialog.getByRole('button', { name: 'Confirm' }).click();

    // The first second factor comes with recovery codes, and lets them
    // carry on to the page they were going to.
    await expect(
        page.getByRole('heading', { name: 'Save your recovery codes' }),
    ).toBeVisible();
    await page
        .getByRole('button', { name: 'I’ve saved these, continue' })
        .click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto('/settings/security');
    await methods(page)
        .getByRole('listitem')
        .filter({ hasText: 'Authenticator app' })
        .getByRole('button', { name: 'Manage' })
        .click();
    await page.getByRole('menuitem', { name: 'Rename' }).click();
    await methods(page).getByRole('textbox').fill('Work phone');
    await methods(page).getByRole('button', { name: 'Save' }).click();
    await expect(
        methods(page).getByRole('listitem').filter({ hasText: 'Work phone' }),
    ).toHaveCount(1);

    await methods(page)
        .getByRole('listitem')
        .filter({ hasText: 'Recovery codes' })
        .getByRole('button', { name: 'Manage' })
        .click();
    await page.getByRole('menuitem', { name: 'Make new codes' }).click();
    await page.getByRole('button', { name: 'I’ve saved these' }).click();
    await expect(page.getByText('New recovery codes saved.')).toBeVisible();

    await page.getByRole('button', { name: 'Change', exact: true }).click();
    await page.getByLabel('Current password').fill(user.password);
    await page
        .getByLabel('New password', { exact: true })
        .fill('another passphrase long enough');
    await page
        .getByLabel('Confirm new password')
        .fill('another passphrase long enough');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(
        page.getByText('Your password has been changed.'),
    ).toBeVisible();
    await expect(page.getByLabel('Current password')).toBeHidden();
});
