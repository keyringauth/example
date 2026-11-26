import { Link } from '@tanstack/react-router';
import { TriangleAlert } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@keyringjs/ui-react/alert';
import { useSignInAlerts } from '@/keyring/notices';

// The entry types in keyring.security_log.alerts, which come with the
// answer that completes the next sign in.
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

const timeAgo = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

/** How long ago, as Settings → Security shows it. */
function ago(iso: string): string {
    const minutes = Math.round((new Date(iso).getTime() - Date.now()) / 60000);

    if (Math.abs(minutes) < 60) {
        return timeAgo.format(minutes, 'minute');
    }

    if (Math.abs(minutes) < 60 * 24) {
        return timeAgo.format(Math.round(minutes / 60), 'hour');
    }

    return timeAgo.format(Math.round(minutes / 60 / 24), 'day');
}

/**
 * The "was this you?" banner, for the alerts of the sign in that brought
 * the user here. Shown once: the next page doesn't have them.
 */
export function SignInAlerts() {
    const alerts = useSignInAlerts();

    if (alerts.length === 0) {
        return null;
    }

    return (
        <Alert variant="destructive">
            <TriangleAlert />
            <AlertTitle>Was this you?</AlertTitle>
            <AlertDescription>
                <ul className="list-disc pl-4">
                    {alerts.map((alert) => (
                        <li key={`${alert.type}:${alert.at}`}>
                            {alertText[alert.type] ?? alert.type} ({alert.ip},{' '}
                            {ago(alert.at)})
                        </li>
                    ))}
                </ul>
                <p className="mt-2">
                    If not,{' '}
                    <Link to="/settings/security" className="underline">
                        check your devices and change your password
                    </Link>
                    .
                </p>
            </AlertDescription>
        </Alert>
    );
}
