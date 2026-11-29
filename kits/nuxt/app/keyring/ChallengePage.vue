<script setup lang="ts">
import {
    useChallenge,
    type Challenge as ChallengeState,
    type Purpose,
} from '@keyringjs/keyring/vue-headless';
import {
    ChevronRight,
    Fingerprint,
    KeyRound,
    LifeBuoy,
    Mail,
    ShieldCheck,
    Smartphone,
    Usb,
} from 'lucide-vue-next';
import { computed, ref, type Component } from 'vue';
import { Checkbox } from '@keyringjs/ui-vue/checkbox';
import InputError from '@keyringjs/ui-vue/components/InputError.vue';
import {
    codeLength,
    factors,
    type Challenge,
} from '@keyringjs/ui-vue/keyring/factors';
import { Label } from '@keyringjs/ui-vue/label';
import AuthLayout from '@keyringjs/ui-vue/layouts/AuthLayout.vue';
import { Spinner } from '@keyringjs/ui-vue/spinner';
import { cn } from '@keyringjs/ui-vue/utils';
import { useKeyringNavigate } from './navigate';

/**
 * The second step of signing in (purpose "login") and step-up confirmation
 * (purpose "confirm"). The props load in the browser once mounted: the
 * challenge belongs to the browser that signed in.
 */
const { purpose } = defineProps<{ purpose: Purpose }>();

const factorLabels: Record<string, string> = {
    password: 'Password',
    passkey: 'Passkey',
    'security-key': 'Security key',
    totp: 'Authenticator app',
    'email-code': 'Email code',
    recovery: 'Recovery code',
};

const factorIcons: Record<string, Component> = {
    password: KeyRound,
    passkey: Fingerprint,
    'security-key': Usb,
    totp: Smartphone,
    'email-code': Mail,
    recovery: LifeBuoy,
};

// What a step-up asks for depends on the account: the strongest proof it has.
const confirmCopy: Record<string, string> = {
    'security-key':
        'This changes how you sign in, so we need your security key: the strongest proof your account has.',
    passkey:
        'This changes how you sign in, so we need your passkey: the strongest proof your account has.',
};

const pending = useChallenge(purpose, factors, {
    navigate: useKeyringNavigate(),
});
const challenge = computed(() =>
    pending.props ? (pending as ChallengeState) : null,
);
const showAlternatives = ref(false);

const icon = computed(
    () => factorIcons[challenge.value?.props.factor ?? ''] ?? ShieldCheck,
);
const heading = computed(() =>
    challenge.value?.props.purpose === 'login'
        ? 'Verify it’s you'
        : 'Confirm it’s you',
);
const length = computed(() =>
    challenge.value ? codeLength(challenge.value as unknown as Challenge) : 6,
);

/** What to do, under the heading. */
const prompt = computed(() => {
    const props = challenge.value?.props;

    switch (props?.factor) {
        case 'password':
            return 'Enter your password to continue.';
        case 'totp':
            return `Enter the ${length.value}-digit code from your authenticator app.`;
        case 'email-code':
            return props.challenge.sent
                ? `Enter the ${length.value}-digit code we sent to`
                : 'We’ll email a code to';
        case 'recovery':
            return 'Enter one of the recovery codes you saved.';
        case 'passkey':
            return 'Use your passkey to continue.';
        case 'security-key':
            return `Insert and tap your security key (${props.authenticator.name}).`;
        default:
            return 'Use one of your sign-in methods to continue.';
    }
});

/** The prompt, or for step-up, why it's asked for. */
const description = computed(() => {
    const props = challenge.value?.props;

    if (props?.purpose !== 'confirm') {
        return prompt.value;
    }

    return (
        confirmCopy[props.factor] ??
        `This changes how you sign in, so we need to check it’s really you. ${prompt.value}`
    );
});

/** The address an emailed code goes to, on a line of its own. */
const hint = computed(() => {
    const props = challenge.value?.props;

    return props?.factor === 'email-code' && !confirmCopy[props.factor]
        ? String(props.authenticator.hint ?? '')
        : null;
});
</script>

<template>
    <AuthLayout v-if="!challenge">
        <div v-if="pending.loading" class="flex justify-center py-6">
            <Spinner />
        </div>
        <InputError v-else :message="pending.error" />
    </AuthLayout>

    <AuthLayout v-else>
        <div class="grid gap-6">
            <header class="flex flex-col items-center gap-4 text-center">
                <span
                    class="flex size-12 items-center justify-center rounded-full bg-linear-to-b from-accent-400 to-accent-700 text-white shadow-[inset_0_1px_0_0_rgb(255_255_255/0.25),0_0_0_4px_var(--color-accent-0),0_0_0_5px_var(--color-accent-50),0_2px_4px_0_rgb(0_0_0/0.15)] dark:shadow-[inset_0_1px_0_0_rgb(255_255_255/0.2),0_0_0_4px_rgb(255_255_255/0.04),0_0_0_4.5px_var(--color-deep-gray-600),0_2px_4px_0_rgb(0_0_0/0.5)]"
                >
                    <component :is="icon" class="size-5" aria-hidden="true" />
                </span>
                <div class="space-y-1.5">
                    <h1 class="text-xl font-medium tracking-tight">
                        {{ heading }}
                    </h1>
                    <p class="text-sm text-balance text-muted-foreground">
                        {{ description
                        }}<template v-if="hint !== null">
                            <span class="block font-medium text-foreground">{{
                                hint
                            }}</span></template
                        >
                    </p>
                </div>
            </header>

            <InputError class="text-center" :message="challenge.error" />

            <component
                :is="challenge.component"
                v-if="challenge.component"
                :key="`${challenge.props.factor}:${challenge.props.authenticator.id}`"
                :challenge="challenge"
            />
            <p v-else class="text-sm text-destructive-foreground">
                This page doesn't know the "{{ challenge.props.factor }}" factor
                yet.
            </p>

            <div
                v-if="challenge.props.canTrustDevice"
                class="flex items-center gap-2.5"
            >
                <Checkbox id="trust" v-model="challenge.form.trust" />
                <Label for="trust">Don't ask again on this device</Label>
            </div>

            <div
                v-if="challenge.props.alternatives.length > 0"
                class="-mx-6 -mb-6 rounded-b-2xl border-t bg-tint px-6 py-4 sm:-mx-8 sm:-mb-8 sm:px-8"
            >
                <p class="text-center text-[13px] text-muted-foreground">
                    Can’t use this?
                    <button
                        type="button"
                        :aria-expanded="showAlternatives"
                        aria-controls="alternatives"
                        class="font-medium text-foreground underline decoration-border underline-offset-4 outline-none hover:decoration-current focus-visible:decoration-current"
                        @click="showAlternatives = !showAlternatives"
                    >
                        Try another way
                    </button>
                </p>

                <ul
                    v-if="showAlternatives"
                    id="alternatives"
                    class="mt-4 grid gap-1 rounded-xl bg-card p-1 shadow-card"
                >
                    <li
                        v-for="option in challenge.props.alternatives"
                        :key="`${option.factor}:${option.id}`"
                    >
                        <button
                            type="button"
                            :class="
                                cn(
                                    'group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors duration-150 outline-none hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring',
                                )
                            "
                            @click="challenge.switchTo(option)"
                        >
                            <span
                                class="flex size-8 shrink-0 items-center justify-center rounded-full bg-tint text-muted-foreground shadow-raised"
                            >
                                <component
                                    :is="
                                        factorIcons[option.factor] ??
                                        ShieldCheck
                                    "
                                    class="size-4"
                                    aria-hidden="true"
                                />
                            </span>
                            <span class="grid min-w-0 flex-1">
                                <span class="truncate text-sm font-medium">{{
                                    option.name
                                }}</span>
                                <span
                                    class="truncate text-xs text-muted-foreground"
                                    >{{
                                        option.hint ??
                                        factorLabels[option.factor] ??
                                        option.factor
                                    }}</span
                                >
                            </span>
                            <ChevronRight
                                class="size-4 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none"
                                aria-hidden="true"
                            />
                        </button>
                    </li>
                </ul>
            </div>
        </div>
    </AuthLayout>
</template>
