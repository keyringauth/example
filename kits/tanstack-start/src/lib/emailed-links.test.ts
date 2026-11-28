import { describe, expect, test } from 'vite-plus/test';
import { isEmailedLink } from './emailed-links';

describe('the pages emailed links open', () => {
    test('are these, at Keyring’s paths', () => {
        for (const path of [
            '/reset-password/token',
            '/email/verify/1/hash',
            '/email-changes/1/confirm/token',
            '/devices/1/report',
        ]) {
            expect(isEmailedLink(path), path).toBe(true);
        }
    });

    test('with a trailing slash, or at another case', () => {
        for (const path of [
            '/reset-password/token/',
            '/email/verify/1/hash/',
            '/email-changes/1/confirm/token/',
            '/devices/1/report/',
            '/Reset-Password/token',
            '/DEVICES/1/Report/',
        ]) {
            expect(isEmailedLink(path), path).toBe(true);
        }
    });

    test('and no others', () => {
        for (const path of [
            '/reset-password',
            '/reset-password/token/more',
            '/email/verify',
            '/email/verify/1',
            '/devices/1',
            '/devices/1/report/x',
            '/dashboard',
        ]) {
            expect(isEmailedLink(path), path).toBe(false);
        }
    });
});
