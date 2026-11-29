import { expect, type Locator, type Page, test } from '@playwright/test';
import {
    configureApp,
    createUser,
    emailedLink,
    forgetRateLimits,
    mailSentSoFar,
    signInWithPassword,
    signInWithTwoFactors,
} from './helpers';

/**
 * Every page, in light and dark, at a desktop and a phone's width. Both kits
 * compare against the same screenshots (tests/e2e/screenshots, made from the
 * Inertia kit), so a page that drifts from the other kit's fails. What
 * changes from run to run is masked: times and IP addresses. The pages are
 * shot as they load, so no QR code or recovery code is on them.
 *
 * They're made with the browser in Playwright's Docker image, as CI runs
 * them (tests/e2e/container.sh). To make them again after changing a page
 * on purpose, change both kits, then run `npm run test:browser:screenshots`
 * (the Inertia kit, with --update-snapshots) and check the TanStack kit
 * still matches with `E2E_KIT=tanstack-start tests/e2e/container.sh
 * screenshots`.
 */

const sizes = {
    desktop: { width: 1280, height: 800 },
    mobile: { width: 390, height: 844 },
};

const schemes = ['light', 'dark'] as const;

const password = 'a passphrase long enough alone';

/**
 * What changes from one run to the next, covered in the screenshots: times
 * ("this minute", in a <time>) and IP addresses (in a span of their own,
 * components/keyring/details.tsx), and nothing around them, so a change to
 * a place, a hint or the wording still shows.
 */
function dynamic(page: Page): Locator[] {
    return [
        page.locator('time'),
        page.getByText(/^(\d{1,3}(\.\d{1,3}){3}|[\da-f]*:[\da-f:]+)$/i),
    ];
}

/**
 * The page as it is now, in each scheme and size. `prepare` runs after each
 * change, for anything the page needs before it's shot (such as a reload).
 */
async function shoot(
    page: Page,
    name: string,
    prepare: () => Promise<unknown> = () => page.reload(),
): Promise<void> {
    for (const scheme of schemes) {
        await page.emulateMedia({ colorScheme: scheme });

        for (const [size, viewport] of Object.entries(sizes)) {
            await page.setViewportSize(viewport);
            await prepare();
            await page.waitForLoadState('networkidle');
            // Nothing hovered or focused by the pointer.
            await page.mouse.move(0, 0);
            await page.evaluate(() => document.fonts.ready);

            await expect(page).toHaveScreenshot(
                `${name}-${scheme}-${size}.png`,
                { fullPage: true, mask: dynamic(page) },
            );
        }
    }
}

test.beforeEach(() => forgetRateLimits());

test('the guest pages', async ({ page }) => {
    for (const [name, path] of [
        ['welcome', '/'],
        ['login', '/login'],
        ['register', '/register'],
        ['forgot-password', '/forgot-password'],
        ['reset-password', '/reset-password/token?email=guest%40example.com'],
    ]) {
        await page.goto(path);
        await shoot(page, name);
    }
});

test('the second step of a sign in', async ({ page }) => {
    const user = createUser({
        twoFactor: true,
        name: 'Test User',
        email: 'challenge@example.com',
    });

    await signInWithPassword(page, user.email, user.password);
    await expect(page).toHaveURL(/\/login\/challenge/);
    await expect(
        page.getByLabel('Code from your authenticator app'),
    ).toBeVisible();

    // A reload would load the challenge again, which is the same one.
    await shoot(page, 'challenge', async () => {
        await page.reload();
        await expect(
            page.getByLabel('Code from your authenticator app'),
        ).toBeVisible();
    });
});

test('the signed-in pages', async ({ page }) => {
    const user = createUser({
        twoFactor: true,
        password,
        name: 'Test User',
        email: 'test@example.com',
    });

    await signInWithTwoFactors(page, user);

    for (const [name, path] of [
        ['dashboard', '/dashboard'],
        ['profile', '/settings/profile'],
        ['security', '/settings/security'],
        ['appearance', '/settings/appearance'],
    ]) {
        await page.goto(path);
        await expect(page).toHaveURL(new RegExp(path));
        await shoot(page, name);
    }

    // Step-up, asked for the authenticator app's code.
    await page.goto('/confirm');
    await expect(
        page.getByLabel('Code from your authenticator app'),
    ).toBeVisible();
    await shoot(page, 'confirm', async () => {
        await page.reload();
        await expect(
            page.getByLabel('Code from your authenticator app'),
        ).toBeVisible();
    });
});

test('someone held to add a second factor', async ({ page }) => {
    const user = createUser({
        password,
        name: 'Test User',
        email: 'held@example.com',
    });

    await signInWithPassword(page, user.email, user.password);
    await expect(page).toHaveURL(/\/settings\/security/);
    await expect(
        page.getByText('Add a second factor to carry on'),
    ).toBeVisible();
    await shoot(page, 'security-held');
});

test('the pages emailed links open', async ({ page, browser }) => {
    const user = createUser({
        twoFactor: true,
        password,
        name: 'Test User',
        email: 'links@example.com',
    });
    let mail = mailSentSoFar();

    await signInWithTwoFactors(page, user);

    // "This wasn't me", from the new sign-in email.
    const report = await emailedLink(
        /http:\/\/localhost:\d+\/devices\/\w+\/report\?[^\s"<]+/,
        mail,
    );
    const inbox = await (await browser.newContext()).newPage();

    await inbox.goto(report);
    await expect(inbox.getByText(/This signs out .+ and every/)).toBeVisible();
    await shoot(inbox, 'device-report');

    // Confirming a new email address.
    mail = mailSentSoFar();
    await page.goto('/settings/profile');
    await page.getByLabel('New email address').fill('new@example.com');
    await page.getByRole('button', { name: 'Send confirmation' }).click();
    await expect(page.getByText('Changing to new@example.com')).toBeVisible();
    await shoot(page, 'profile-email-change');

    await inbox.goto(
        await emailedLink(
            /http:\/\/localhost:\d+\/email-changes\/\w+\/confirm\/\w+/,
            mail,
        ),
    );
    await expect(
        inbox.getByText(
            'Press the button to confirm this email address change.',
        ),
    ).toBeVisible();
    await shoot(inbox, 'email-change');
});

test('verifying a new address', async ({ page }) => {
    // Only with KEYRING_REVEAL_TAKEN=true is a new user signed in before
    // verifying, and sees the verify-email page.
    await configureApp({ KEYRING_REVEAL_TAKEN: 'true' });

    try {
        const mail = mailSentSoFar();

        await page.goto('/register');
        await page.getByLabel('Name').fill('Test User');
        await page.getByLabel('Email address').fill('verify@example.com');
        await page.getByLabel('Password', { exact: true }).fill(password);
        await page.getByLabel('Confirm password').fill(password);
        await page.getByRole('button', { name: 'Create account' }).click();

        await expect(page).toHaveURL(/\/email\/verify$/);
        await shoot(page, 'verify-email');

        await page.goto(
            await emailedLink(
                /http:\/\/localhost:\d+\/email\/verify\/\d+\/\w+\?expires=\d+&(?:amp;)?signature=\w+/,
                mail,
            ),
        );
        await expect(
            page.getByRole('button', { name: 'Verify email address' }),
        ).toBeVisible();
        await shoot(page, 'email-verification');
    } finally {
        await configureApp();
    }
});
