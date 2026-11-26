import { Link } from '@tanstack/react-router';
import { TriangleAlert } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@keyringjs/ui-react/alert';
import { ago, alertText } from '@keyringjs/ui-react/keyring/format';
import { useSignInAlerts } from '@/keyring/notices';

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
