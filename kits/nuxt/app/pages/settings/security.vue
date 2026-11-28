<script setup lang="ts">
import type { Session } from '@keyringjs/keyring/vue-headless';
import { KeyRound, Lock, ShieldAlert, ShieldCheck } from 'lucide-vue-next';
import { computed, watch } from 'vue';
import { toast } from 'vue-sonner';
import { Alert, AlertDescription, AlertTitle } from '@keyringjs/ui-vue/alert';
import { Badge } from '@keyringjs/ui-vue/badge';
import Activity, {
    type ActivityRow,
} from '@keyringjs/ui-vue/components/keyring/Activity.vue';
import type { DeviceRow } from '@keyringjs/ui-vue/components/keyring/Devices.vue';
import SignedIn from '@keyringjs/ui-vue/components/keyring/SignedIn.vue';
import SignInMethods, {
    type AuthenticatorRow,
} from '@keyringjs/ui-vue/components/keyring/SignInMethods.vue';
import { InsetCard, InsetCardBody } from '@keyringjs/ui-vue/inset-card';
import type { Freeze } from '@keyringjs/ui-vue/keyring/changes';
import { fullDate } from '@keyringjs/ui-vue/keyring/format';
import { definePageMeta } from '#imports';
import { forgetIntended, useNotice } from '~/keyring/notices';
import { loadPage, usePageProps, usePageTitle } from '~/lib/page';
import { useFlashed } from '~/lib/router-adapter';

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
definePageMeta({
    middleware: [loadPage('/settings/security')],
    breadcrumbs: [{ title: 'Security settings', href: '/settings/security' }],
});

usePageTitle('Security settings');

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

const props = usePageProps<Props>();
// Why another page sent the user here (a hold's reason is the notices
// below), and the status of a change made on this page.
const notice = useNotice();
const flashed = useFlashed();
const otherSessions = computed(
    () => props.value.sessions.filter((session) => !session.current).length,
);

watch(notice, (value) => {
    if (value && !value.error && !noticeStatuses.includes(value.status ?? '')) {
        toast.success(value.message);
    }
});

watch(
    flashed,
    (value) => {
        if (value && !noticeStatuses.includes(value.status ?? '')) {
            toast.success(value.statusMessage);
        }
    },
    { immediate: true },
);

// Nothing holds them now, so no page a hold kept is waiting: one left from
// a hold that ended some other way never sends them on later.
watch(
    () => props.value.hasSecondFactor && !props.value.mustChangePassword,
    (free) => {
        if (free && import.meta.client) {
            void forgetIntended();
        }
    },
    { immediate: true },
);
</script>

<template>
    <h1 class="sr-only">Security settings</h1>

    <InsetCard wash aria-labelledby="security-summary">
        <div class="flex items-start gap-3 p-3">
            <span
                class="flex size-9 shrink-0 items-center justify-center rounded-full bg-raised text-primary shadow-raised dark:text-accent-200"
            >
                <ShieldCheck class="size-4.5" aria-hidden="true" />
            </span>
            <div class="min-w-0 space-y-1">
                <h2 id="security-summary" class="text-base font-medium">
                    Security
                </h2>
                <p class="text-[13px] leading-5 text-muted-foreground">
                    How you sign in, where you’re signed in and what’s happened
                    on your account lately.
                </p>
            </div>
        </div>
        <InsetCardBody
            class="flex flex-wrap items-center gap-2 px-4 py-3 text-sm text-muted-foreground"
        >
            This session:
            <Badge :variant="assuranceTones[props.assurance]">
                {{ assuranceLabels[props.assurance] }}
            </Badge>
        </InsetCardBody>
    </InsetCard>

    <!-- Keyring sends people here from every other page while one of these
         is true (keyring.password_change_url and keyring.enrollment_url),
         so the page says why. -->
    <Alert v-if="props.mustChangePassword" variant="destructive">
        <ShieldAlert />
        <AlertTitle>Choose a new password to carry on</AlertTitle>
        <AlertDescription>
            Your password may be known to someone else, so the rest of the app
            is closed until you change it below, under Password.
        </AlertDescription>
    </Alert>

    <Alert v-if="!props.hasSecondFactor" variant="warning">
        <KeyRound />
        <AlertTitle>Add a second factor to carry on</AlertTitle>
        <AlertDescription>
            Everyone here signs in with two factors. Add a passkey, a security
            key or an authenticator app below, and the rest of the app opens up.
            An emailed code doesn’t count: it’s an extra step, not a second
            factor.
        </AlertDescription>
    </Alert>

    <!-- A new sign-in method, or one removed lately, holds changes to the
         others for a while (Keyring's frozen sign-in methods). -->
    <Alert v-if="props.frozen">
        <Lock />
        <AlertTitle>
            Some changes are on hold until {{ fullDate(props.frozen.until) }}
        </AlertTitle>
        <AlertDescription>{{ props.frozen.message }}</AlertDescription>
    </Alert>

    <SignInMethods
        :authenticators="props.authenticators"
        :enrollable="props.enrollable"
        :password-to-add="props.passwordToAdd"
        :frozen="props.frozen"
        :has-second-factor="props.hasSecondFactor"
        :other-sessions="otherSessions"
        :must-change-password="props.mustChangePassword"
    />

    <SignedIn :devices="props.devices" :sessions="props.sessions" />

    <Activity :activity="props.activity" />
</template>
