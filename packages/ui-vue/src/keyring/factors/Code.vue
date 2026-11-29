<script setup lang="ts">
import { computed } from 'vue';
import CodeInput from '@keyringjs/ui-vue/components/CodeInput.vue';
import InputError from '@keyringjs/ui-vue/components/InputError.vue';
import { Button } from '@keyringjs/ui-vue/button';
import { Input } from '@keyringjs/ui-vue/input';
import { Label } from '@keyringjs/ui-vue/label';
import { codeLength, type Challenge } from '@keyringjs/ui-vue/keyring/factors';
import SubmitButton from './SubmitButton.vue';

const props = defineProps<{ challenge: Challenge }>();

const sendsCodes = computed(
    () => props.challenge.props.factor === 'email-code',
);
const length = computed(() => codeLength(props.challenge));
const complete = computed(
    () => String(props.challenge.form.code ?? '').length === length.value,
);

function submitCode() {
    if (complete.value) {
        props.challenge.submit();
    }
}
</script>

<template>
    <div
        v-if="sendsCodes && !challenge.props.challenge.sent"
        class="grid gap-4 text-center"
    >
        <p class="text-[13px] text-muted-foreground">
            It's an extra step after your password, not a second factor.
        </p>
        <Button class="w-full" @click="challenge.send()">Send code</Button>
    </div>

    <form
        v-else-if="challenge.props.factor === 'recovery'"
        method="post"
        class="grid gap-6"
        @submit.prevent="challenge.submit()"
    >
        <div class="grid gap-2">
            <Label for="code">Recovery code</Label>
            <!-- eslint-disable-next-line vue/no-mutating-props -->
            <Input
                id="code"
                v-model="props.challenge.form.code"
                class="font-mono tracking-wider"
                autocomplete="one-time-code"
                autocapitalize="none"
                :spellcheck="false"
                autofocus
                required
                :aria-invalid="challenge.form.errors.code ? true : undefined"
                aria-describedby="code-hint"
            />
            <p id="code-hint" class="text-xs text-muted-foreground">
                Dashes or not.
                {{ challenge.props.authenticator.remaining ?? 0 }}
                left.
            </p>
            <InputError :message="challenge.form.errors.code" />
        </div>
        <SubmitButton :challenge="challenge">Verify</SubmitButton>
    </form>

    <form v-else method="post" class="grid gap-6" @submit.prevent="submitCode">
        <div class="grid gap-3">
            <!-- The heading above says where the code comes from, so the
                 label is for screen readers (and tests) only. -->
            <Label for="code" class="sr-only">
                {{
                    sendsCodes
                        ? 'Code from your email'
                        : 'Code from your authenticator app'
                }}
            </Label>
            <!-- eslint-disable-next-line vue/no-mutating-props -->
            <CodeInput
                id="code"
                v-model="props.challenge.form.code"
                :length="length"
                :invalid="Boolean(challenge.form.errors.code)"
                :aria-describedby="
                    challenge.form.errors.code ? 'code-error' : undefined
                "
                autofocus
            />
            <InputError
                id="code-error"
                class="text-center"
                :message="challenge.form.errors.code"
            />
        </div>

        <p
            v-if="sendsCodes"
            class="text-center text-[13px] text-muted-foreground"
        >
            Didn't get it?
            <button
                type="button"
                class="font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:underline dark:text-accent-200"
                @click="challenge.send()"
            >
                Send a new code
            </button>
        </p>

        <SubmitButton :challenge="challenge" :disabled="!complete">
            Verify
        </SubmitButton>
    </form>
</template>
