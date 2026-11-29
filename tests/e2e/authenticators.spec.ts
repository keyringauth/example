import { expect, type Page, test } from '@playwright/test';
import {
    chooseToAdd,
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

    // A first second factor takes the password, asked for before anything
    // else, and a wrong one is said so on the field.
    await chooseToAdd(page, 'Authenticator app', 'not the password');

    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Enter your password');
    await expect(dialog.getByText('The password is incorrect.')).toBeVisible();
    await dialog.getByLabel('Password').fill(user.password);
    await dialog.getByRole('button', { name: 'Continue' }).click();

    // The QR code, and the secret under it, then a code from the app.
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

test('holds changes to the older sign-in methods while a new one is new', async ({
    page,
}) => {
    const user = createUser({ twoFactor: true, addedLately: true });
    await signInWithTwoFactors(page, user);
    await page.goto('/settings/security');

    // The page says so, and which methods it holds: the app and codes the
    // account has had a while, not the new phone.
    await expect(
        page.getByText(/Some changes are on hold until/),
    ).toBeVisible();
    await expect(
        methods(page)
            .getByRole('listitem')
            .filter({ hasText: 'on hold until' }),
    ).toHaveCount(2);
    const newPhone = methods(page)
        .getByRole('listitem')
        .filter({ hasText: 'New phone' });
    await expect(newPhone).not.toContainText('on hold');

    // Removing the older app is refused, and the refusal says why.
    await methods(page)
        .getByRole('listitem')
        .filter({ hasText: 'on hold until' })
        .filter({ hasText: 'Authenticator app' })
        .getByRole('button', { name: 'Manage' })
        .click();
    await page.getByRole('menuitem', { name: 'Remove' }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('This change is on hold');
    await expect(dialog).toContainText('A sign-in method was added recently.');
    await dialog.getByRole('button', { name: 'OK' }).click();
    await expect(dialog).toBeHidden();
    await expect(
        methods(page)
            .getByRole('listitem')
            .filter({ hasText: 'on hold until' }),
    ).toHaveCount(2);

    // The new one can always go, and with it the hold.
    await newPhone.getByRole('button', { name: 'Manage' }).click();
    await page.getByRole('menuitem', { name: 'Remove' }).click();
    await expect(newPhone).toHaveCount(0);
    await expect(page.getByText(/Some changes are on hold until/)).toBeHidden();
});
