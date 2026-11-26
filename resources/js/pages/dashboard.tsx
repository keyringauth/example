import { Head, Link, usePage } from '@inertiajs/react';
import { TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { ago } from '@/components/keyring/sign-in-methods';
import { Alert, AlertDescription, AlertTitle } from '@keyringjs/ui-react/alert';
import StatusMessage from '@keyringjs/ui-react/components/status-message';
import { PlaceholderPattern } from '@keyringjs/ui-react/placeholder-pattern';
import { dashboard } from '@/routes';
import { edit as editSecurity } from '@/routes/security';

type KeyringAlert = {
    type: string;
    factor: string | null;
    at: string;
    ip: string | null;
};

// The entry types in keyring.security_log.alerts, which Keyring shows once
// after the next sign in.
const alertText: Record<string, string> = {
    second_factor_failed:
        'Someone entered your password but failed the second step',
    device_reported:
        'A device was signed out from a “this wasn’t me” link in an email',
    email_change_reverted: 'A change to your email address was undone',
    clone_suspected: 'One of your security keys looked like a copy',
    remember_me_reused:
        'A “remember me” cookie was used twice, so that session was ended',
};

type Props = {
    /** What goes under the alerts, in place of the placeholders. */
    children?: ReactNode;
};

export default function Dashboard({ children }: Props) {
    const { keyringAlerts, replaceRecoveryCodes, statusMessage } = usePage<{
        keyringAlerts: KeyringAlert[];
        replaceRecoveryCodes: boolean;
        statusMessage: string | null;
    }>().props;

    return (
        <>
            <Head title="Dashboard" />
            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6">
                {keyringAlerts.length > 0 && (
                    <Alert variant="destructive">
                        <TriangleAlert />
                        <AlertTitle>Was this you?</AlertTitle>
                        <AlertDescription>
                            <ul className="list-disc pl-4">
                                {keyringAlerts.map((alert) => (
                                    <li key={`${alert.type}:${alert.at}`}>
                                        {alertText[alert.type] ?? alert.type} (
                                        {alert.ip}, {ago(alert.at)})
                                    </li>
                                ))}
                            </ul>
                            <p className="mt-2">
                                If not,{' '}
                                <Link
                                    href={editSecurity()}
                                    className="underline"
                                >
                                    check your devices and change your password
                                </Link>
                                .
                            </p>
                        </AlertDescription>
                    </Alert>
                )}

                {replaceRecoveryCodes && (
                    <Alert variant="warning">
                        <TriangleAlert />
                        <AlertTitle>Make new recovery codes</AlertTitle>
                        <AlertDescription>
                            <p>
                                One of your recovery codes has been used.{' '}
                                <Link
                                    href={editSecurity()}
                                    className="underline"
                                >
                                    Make a new set
                                </Link>{' '}
                                and save it, so you still have a way back in.
                            </p>
                        </AlertDescription>
                    </Alert>
                )}

                {statusMessage && (
                    <StatusMessage>{statusMessage}</StatusMessage>
                )}

                {children ?? (
                    <>
                        <div className="grid auto-rows-min gap-4 md:grid-cols-3">
                            {[1, 2, 3].map((n) => (
                                <div
                                    key={n}
                                    className="relative aspect-video overflow-hidden rounded-xl border border-sidebar-border/70 dark:border-sidebar-border"
                                >
                                    <PlaceholderPattern className="absolute inset-0 size-full stroke-neutral-900/20 dark:stroke-neutral-100/20" />
                                </div>
                            ))}
                        </div>
                        <div className="relative min-h-[100vh] flex-1 overflow-hidden rounded-xl border border-sidebar-border/70 md:min-h-min dark:border-sidebar-border">
                            <PlaceholderPattern className="absolute inset-0 size-full stroke-neutral-900/20 dark:stroke-neutral-100/20" />
                        </div>
                    </>
                )}
            </div>
        </>
    );
}

Dashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dashboard',
            href: dashboard(),
        },
    ],
};
