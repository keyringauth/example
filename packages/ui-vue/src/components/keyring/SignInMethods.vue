<script lang="ts">
import type { Authenticator } from '@keyringjs/keyring/vue';

/**
 * A sign-in method as Keyring's factors present it (name, hint, when it was
 * added and last used), plus whether it's the one asked for first, and
 * whether the freeze holds it: one the account has had a while, which
 * can't be removed, renamed or replaced while sign-in methods are frozen.
 */
export type AuthenticatorRow = Authenticator & {
    id: string;
    isDefault: boolean;
    frozen?: boolean;
};

/** An authenticator app or email codes, half added. */
export type Pending = {
    factor: 'totp' | 'email-code';
    enrollment: Record<string, any>;
} | null;
</script>

<script setup lang="ts">
import { KeyRound, Plus, ShieldCheck } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import {
    beginEnrollment,
    enroll,
    supportsWebAuthn,
} from '@keyringjs/keyring/vue';
import { router } from '@keyringjs/ui-vue/adapter';
import AuthenticatorItem from '@keyringjs/ui-vue/components/keyring/AuthenticatorItem.vue';
import ChangePassword from '@keyringjs/ui-vue/components/keyring/ChangePassword.vue';
import ConfirmCodeDialog from '@keyringjs/ui-vue/components/keyring/ConfirmCodeDialog.vue';
import FrozenChangeDialog from '@keyringjs/ui-vue/components/keyring/FrozenChangeDialog.vue';
import PasswordToAddDialog, {
    type PasswordToAdd,
} from '@keyringjs/ui-vue/components/keyring/PasswordToAddDialog.vue';
import RecoveryCodesDialog, {
    type Recovery,
} from '@keyringjs/ui-vue/components/keyring/RecoveryCodesDialog.vue';
import RowIcon from '@keyringjs/ui-vue/components/keyring/RowIcon.vue';
import { Button } from '@keyringjs/ui-vue/button';
import { Checkbox } from '@keyringjs/ui-vue/checkbox';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@keyringjs/ui-vue/dropdown-menu';
import {
    InsetCard,
    InsetCardDescription,
    InsetCardHeader,
    InsetCardList,
    InsetCardTitle,
} from '@keyringjs/ui-vue/inset-card';
import { report, succeed } from '@keyringjs/ui-vue/keyring/actions';
import {
    fieldError,
    type Freeze,
    type FrozenChange,
    frozenFrom,
    type Refused,
} from '@keyringjs/ui-vue/keyring/changes';
import { sameOriginUrl } from '@keyringjs/ui-vue/lib/url';
import { factorInfo, infoFor } from '@keyringjs/ui-vue/keyring/factor-info';
import { factorName } from '@keyringjs/ui-vue/keyring/format';
import { Label } from '@keyringjs/ui-vue/label';
import { Spinner } from '@keyringjs/ui-vue/spinner';

const props = withDefaults(
    defineProps<{
        authenticators: AuthenticatorRow[];
        enrollable: string[];
        /** The factors that take the current password to add. */
        passwordToAdd?: string[];
        /** Why changes to the established methods are held, and until when. */
        frozen?: Freeze | null;
        /** Whether there's a second factor recovery codes could back up. */
        hasSecondFactor: boolean;
        /** How many other sessions the account has, to offer signing them out. */
        otherSessions: number;
        /** Held until the password changes, so its form stays open. */
        mustChangePassword: boolean;
    }>(),
    { passwordToAdd: () => [], frozen: null },
);

const pending = ref<Pending>(null);
const changingPassword = ref(false);
const recovery = ref<Recovery>(null);
const busy = ref(false);
const signOutOthers = ref(false);
const askPassword = ref<PasswordToAdd>(null);
const frozenChange = ref<FrozenChange | null>(null);
let openedDialog = false;
// Only known in the browser. On the server every factor is listed, which
// changes nothing: the menu is closed there.
const webauthn = typeof window === 'undefined' ? true : supportsWebAuthn();
// The page's props change without it remounting, so the hold is read
// every time and not only the first.
const showPasswordForm = computed(
    () => props.mustChangePassword || changingPassword.value,
);

// Someone else being signed in is often why a method is added or removed,
// so the change can end the other sessions with it. Keyring only does that
// when asked: it reads `sign_out_others` on the request that confirms a new
// method or removes one.
const alsoSignOut = computed(
    () => signOutOthers.value && props.otherSessions > 0,
);
const hasRecoveryCodes = computed(() =>
    props.authenticators.some(
        (authenticator) => authenticator.factor === 'recovery',
    ),
);
const offered = computed(() =>
    props.enrollable
        .filter((factor) => factor !== 'recovery')
        .filter(
            (factor) =>
                webauthn || (factor !== 'passkey' && factor !== 'security-key'),
        ),
);

// A user `keyring.enrolled` sent here gets `continue` with their first
// method, the page they were going to, and carries on there once the codes
// are saved, with a full page load. An emailed code gets `continue` too,
// with no codes, though it isn't a second factor, so visiting it sends
// them straight back here as a reload would, keeping the toast. Either
// way, only ever a page on this site, whoever gave it.
function showCodesOrReload(codes?: string[] | null, continueTo?: string) {
    const onThisSite = sameOriginUrl(continueTo);

    if (codes) {
        recovery.value = { codes, continue: continueTo };
    } else if (onThisSite) {
        router.visit(onThisSite);
    } else {
        router.reload();
    }
}

// While the menu fades out, the dialog a choice opens appears under the
// pointer. Left alone, the menu would take focus back from the dialog (as
// the pointer "leaves" the item, and again to return it to the Add
// button), so neither happens once a dialog is on its way.
function keepFocus(event: Event) {
    if (openedDialog) {
        event.preventDefault();
    }
}

function closeAutoFocus(event: Event) {
    if (openedDialog) {
        openedDialog = false;
        event.preventDefault();
    }
}

/** How a factor reads after "add": "a passkey", "an authenticator app". */
function withArticle(factor: string): string {
    if (!(factor in factorInfo)) {
        return 'this sign-in method';
    }

    const name = factorName(factor);

    return `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`;
}

/**
 * Begin adding the factor, and go on to what comes next: the browser's
 * prompt for a key, the QR code or emailed code, or the new recovery
 * codes. Throws whatever Keyring refused.
 */
async function start(factor: string, data: Record<string, unknown>) {
    if (factor === 'passkey' || factor === 'security-key') {
        // Runs the browser ceremony; the first extra factor comes with
        // recovery codes.
        const result = succeed(
            await enroll(factor, {
                ...data,
                sign_out_others: alsoSignOut.value,
            }),
            { reload: false },
        );
        askPassword.value = null;
        showCodesOrReload(result.recoveryCodes, result.continue);
    } else if (factor === 'recovery') {
        // New codes only replace the old ones once the user says they
        // saved them.
        const started = await beginEnrollment('recovery', data);
        recovery.value = {
            codes: started.enrollment.codes,
            enrollment: started.enrollment,
        };
    } else if (factor === 'totp' || factor === 'email-code') {
        const started = await beginEnrollment(factor, data);
        askPassword.value = null;
        pending.value = { factor, enrollment: started.enrollment };
    }
}

/**
 * Add a factor. A first second factor takes the password, asked for before
 * beginning when the page says so, or once Keyring says so. New recovery
 * codes replace the old ones, which Keyring may refuse while the account
 * is frozen, unless proved with a key it's had a while.
 */
async function add(factor: string, password?: string) {
    openedDialog = !['passkey', 'security-key'].includes(factor);

    if (password === undefined && props.passwordToAdd.includes(factor)) {
        openedDialog = true;
        askPassword.value = { factor, label: withArticle(factor) };

        return;
    }

    const data = password === undefined ? {} : { password };
    busy.value = true;

    try {
        await start(factor, data);
    } catch (error) {
        const wrongPassword = fieldError(error, 'password');
        const refused = frozenFrom(error);

        if (wrongPassword !== null) {
            // Shown on the field once a password was sent: before then it
            // only says one is needed, which the dialog says too.
            askPassword.value = {
                factor,
                label: withArticle(factor),
                error: password === undefined ? undefined : wrongPassword,
            };
        } else if (refused) {
            askPassword.value = null;
            frozenChange.value = {
                refused,
                change: { action: 'replace', target: factor },
                retry: (proof) => start(factor, { ...data, proof }),
            };
        } else {
            askPassword.value = null;
            report(error);
        }
    }

    busy.value = false;
}

function submitPassword(password: string) {
    if (askPassword.value) {
        void add(askPassword.value.factor, password);
    }
}

// The codes can't be saved, and the enrollment is spent, so a proof
// begins again with a new set.
function recoveryFrozen(refused: Refused) {
    recovery.value = null;
    frozenChange.value = {
        refused,
        change: { action: 'replace', target: 'recovery' },
        retry: (proof) => start('recovery', { proof }),
    };
}

function codesConfirmed(codes: string[] | null, continueTo?: string) {
    pending.value = null;
    showCodesOrReload(codes, continueTo);
}

function closeRecovery() {
    // Only ever a page on this site, whoever gave it.
    const continueTo = sameOriginUrl(recovery.value?.continue);
    recovery.value = null;

    if (continueTo) {
        window.location.assign(continueTo);
    } else {
        router.reload();
    }
}
</script>

<template>
    <InsetCard aria-labelledby="sign-in-methods">
        <InsetCardHeader>
            <div>
                <InsetCardTitle id="sign-in-methods">
                    Sign-in methods
                </InsetCardTitle>
                <InsetCardDescription>
                    Everything you can use to sign in. With a passkey, security
                    key or authenticator app set up, signing in takes two
                    factors. An emailed code adds a step, but it isn't a second
                    factor.
                </InsetCardDescription>
            </div>

            <DropdownMenu :modal="false">
                <DropdownMenuTrigger as-child>
                    <Button
                        variant="outline"
                        size="sm"
                        class="shrink-0 self-start"
                        :disabled="busy"
                    >
                        <Spinner v-if="busy" />
                        <Plus v-else />
                        Add
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                    align="end"
                    @close-auto-focus="closeAutoFocus"
                >
                    <DropdownMenuItem
                        v-for="factor in offered"
                        :key="factor"
                        @select="add(factor)"
                        @pointerleave="keepFocus"
                    >
                        <component :is="infoFor(factor).icon" />
                        <span class="grid">
                            {{ infoFor(factor).label }}
                            <span
                                v-if="infoFor(factor).note"
                                class="text-xs text-muted-foreground"
                            >
                                {{ infoFor(factor).note }}
                            </span>
                        </span>
                    </DropdownMenuItem>

                    <!-- Codes back up a second factor, so they're only on
                         offer once there is one. A set that exists is
                         replaced from its own row. -->
                    <template
                        v-if="
                            enrollable.includes('recovery') &&
                            hasSecondFactor &&
                            !hasRecoveryCodes
                        "
                    >
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            @select="add('recovery')"
                            @pointerleave="keepFocus"
                        >
                            <ShieldCheck />
                            Recovery codes
                        </DropdownMenuItem>
                    </template>
                </DropdownMenuContent>
            </DropdownMenu>
        </InsetCardHeader>

        <InsetCardList aria-label="Sign-in methods">
            <li class="px-4 py-3">
                <div class="flex items-center gap-3">
                    <RowIcon :icon="KeyRound" />
                    <div class="flex-1">
                        <p class="text-sm font-medium">Password</p>
                        <p class="text-xs text-muted-foreground">
                            What you sign in with first
                        </p>
                    </div>
                    <Button
                        v-if="!mustChangePassword"
                        variant="secondary"
                        size="sm"
                        :aria-expanded="showPasswordForm"
                        aria-controls="change-password"
                        @click="changingPassword = !changingPassword"
                    >
                        Change
                    </Button>
                </div>

                <div
                    v-if="showPasswordForm"
                    id="change-password"
                    class="mt-4 max-w-sm sm:pl-11"
                >
                    <ChangePassword
                        :cancellable="!mustChangePassword"
                        @cancel="changingPassword = false"
                    />
                </div>
            </li>

            <AuthenticatorItem
                v-for="authenticator in authenticators"
                :key="authenticator.id"
                :authenticator="authenticator"
                :sign-out-others="alsoSignOut"
                :frozen-until="frozen?.until ?? null"
                @regenerate="add('recovery')"
                @frozen="(change) => (frozenChange = change)"
            />
        </InsetCardList>

        <div
            v-if="otherSessions > 0"
            class="flex items-center gap-2.5 px-3 pt-1.5 pb-2"
        >
            <Checkbox id="sign-out-others" v-model="signOutOthers" />
            <Label for="sign-out-others">
                Sign out my other sessions when I add or remove a method
            </Label>
        </div>

        <ConfirmCodeDialog
            :pending="pending"
            :sign-out-others="alsoSignOut"
            @done="codesConfirmed"
        />

        <PasswordToAddDialog
            :asking="askPassword"
            :processing="busy"
            @submit="submitPassword"
            @cancel="askPassword = null"
        />

        <FrozenChangeDialog
            :frozen="frozenChange"
            @close="frozenChange = null"
        />

        <RecoveryCodesDialog
            :recovery="recovery"
            :sign-out-others="alsoSignOut"
            @frozen="recoveryFrozen"
            @close="closeRecovery"
        />
    </InsetCard>
</template>
