import type { Session } from '@keyringjs/keyring/react-headless';
import { createFileRoute } from '@tanstack/react-router';
import { KeyRound, Lock, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useEffect } from 'react';
import { toast } from 'sonner';
import Activity, {
    type ActivityRow,
} from '@keyringjs/ui-react/components/keyring/activity';
import { type DeviceRow } from '@keyringjs/ui-react/components/keyring/devices';
import SignInMethods, {
    type AuthenticatorRow,
} from '@keyringjs/ui-react/components/keyring/sign-in-methods';
import SignedIn from '@keyringjs/ui-react/components/keyring/signed-in';
import { Alert, AlertDescription, AlertTitle } from '@keyringjs/ui-react/alert';
import { Badge } from '@keyringjs/ui-react/badge';
import { InsetCard, InsetCardBody } from '@keyringjs/ui-react/inset-card';
import type { Freeze } from '@keyringjs/ui-react/keyring/changes';
import { fullDate } from '@keyringjs/ui-react/keyring/format';
import { follow } from '@/keyring/navigate';
import { forgetIntended, useNotice } from '@/keyring/notices';
import { laravelGet, pageProps } from '@/lib/laravel';
import { useFlashed } from '@/lib/router-adapter';
import { title } from '@/lib/title';

/** GET /settings/security's props (docs/headless-api.md). */
type Props = {
    authenticators: AuthenticatorRow[];
    enrollable: string[];
    /** The factors that take the current password to add. */
    passwordToAdd: string[];
    /** Why changes to the established sign-in methods are held, or null. */
    frozen: Freeze | null;
    devices: DeviceRow[];
    sessions: Session[];
    activity: ActivityRow[];
    assurance: 'None' | 'AAL1' | 'AAL2' | 'AAL3';
    /** A passkey, security key or authenticator app. Emailed codes aren't one. */
    hasSecondFactor: boolean;
    /** Held by Keyring::requirePasswordChange() until the password changes. */
    mustChangePassword: boolean;
};

/**
 * Settings → Security, the Inertia app's page. Laravel's GET
 * /settings/security needs a verification from the last 15 minutes, so a
 * 423 sends the user to /confirm and back here. It's also where Keyring
 * holds a user who has to add a second factor or choose a new password.
 */
export const Route = createFileRoute('/_app/settings/security')({
    loader: async ({ context, location }) =>
        pageProps<Props>(
            await follow(
                await laravelGet('/settings/security'),
                location.href,
                context.me.shared.auth.user?.id,
            ),
        ),
    head: ({ match }) => ({
        meta: [{ title: title('Security settings', match.context) }],
    }),
    staticData: {
        breadcrumbs: [
            { title: 'Security settings', href: '/settings/security' },
        ],
    },
    component: Security,
});

// What the session has proved, as Keyring counts it. A password and an
// emailed code is still one factor, and AAL3 takes a security key whose
// maker vouched for it when it was added (SECURITY_KEY_ATTESTATION).
const assuranceLabels: Record<Props['assurance'], string> = {
    None: 'Nothing proved lately',
    AAL1: 'One factor (AAL1)',
    AAL2: 'Two factors (AAL2)',
    AAL3: 'Attested security key (AAL3)',
};

// Two factors or more is where this app wants everyone.
const assuranceTones: Record<
    Props['assurance'],
    'success' | 'warning' | 'destructive'
> = {
    None: 'destructive',
    AAL1: 'warning',
    AAL2: 'success',
    AAL3: 'success',
};

// Shown in the notices below instead of as a toast.
const noticeStatuses = ['enroll-first', 'change-password'];

function Security() {
    const {
        authenticators,
        enrollable,
        passwordToAdd,
        frozen,
        devices,
        sessions,
        activity,
        assurance,
        hasSecondFactor,
        mustChangePassword,
    } = Route.useLoaderData();
    // Why another page sent the user here (a hold's reason is the notices
    // below), and the status of a change made on this page.
    const notice = useNotice();
    const flashed = useFlashed();

    useEffect(() => {
        if (
            notice &&
            !notice.error &&
            !noticeStatuses.includes(notice.status ?? '')
        ) {
            toast.success(notice.message);
        }
    }, [notice]);

    useEffect(() => {
        if (flashed && !noticeStatuses.includes(flashed.status ?? '')) {
            toast.success(flashed.statusMessage);
        }
    }, [flashed]);

    // Nothing holds them now, so no page a hold kept is waiting: one left
    // from a hold that ended some other way never sends them on later.
    useEffect(() => {
        if (hasSecondFactor && !mustChangePassword) {
            void forgetIntended();
        }
    }, [hasSecondFactor, mustChangePassword]);

    return (
        <>
            <h1 className="sr-only">Security settings</h1>

            <InsetCard wash aria-labelledby="security-summary">
                <div className="flex items-start gap-3 p-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-raised text-primary shadow-raised dark:text-accent-200">
                        <ShieldCheck className="size-4.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 space-y-1">
                        <h2
                            id="security-summary"
                            className="text-base font-medium"
                        >
                            Security
                        </h2>
                        <p className="text-[13px] leading-5 text-muted-foreground">
                            How you sign in, where you’re signed in and what’s
                            happened on your account lately.
                        </p>
                    </div>
                </div>
                <InsetCardBody className="flex flex-wrap items-center gap-2 px-4 py-3 text-sm text-muted-foreground">
                    This session:
                    <Badge variant={assuranceTones[assurance]}>
                        {assuranceLabels[assurance]}
                    </Badge>
                </InsetCardBody>
            </InsetCard>

            {/* Keyring sends people here from every other page while one of
                these is true (keyring.password_change_url and
                keyring.enrollment_url), so the page says why. */}
            {mustChangePassword && (
                <Alert variant="destructive">
                    <ShieldAlert />
                    <AlertTitle>Choose a new password to carry on</AlertTitle>
                    <AlertDescription>
                        Your password may be known to someone else, so the rest
                        of the app is closed until you change it below, under
                        Password.
                    </AlertDescription>
                </Alert>
            )}

            {!hasSecondFactor && (
                <Alert variant="warning">
                    <KeyRound />
                    <AlertTitle>Add a second factor to carry on</AlertTitle>
                    <AlertDescription>
                        Everyone here signs in with two factors. Add a passkey,
                        a security key or an authenticator app below, and the
                        rest of the app opens up. An emailed code doesn’t count:
                        it’s an extra step, not a second factor.
                    </AlertDescription>
                </Alert>
            )}

            {/* A new sign-in method, or one removed lately, holds changes
                to the others for a while (Keyring's frozen sign-in methods). */}
            {frozen && (
                <Alert>
                    <Lock />
                    <AlertTitle>
                        Some changes are on hold until {fullDate(frozen.until)}
                    </AlertTitle>
                    <AlertDescription>{frozen.message}</AlertDescription>
                </Alert>
            )}

            <SignInMethods
                authenticators={authenticators}
                enrollable={enrollable}
                passwordToAdd={passwordToAdd}
                frozen={frozen}
                hasSecondFactor={hasSecondFactor}
                otherSessions={
                    sessions.filter((session) => !session.current).length
                }
                mustChangePassword={mustChangePassword}
            />

            <SignedIn devices={devices} sessions={sessions} />

            <Activity activity={activity} />
        </>
    );
}
