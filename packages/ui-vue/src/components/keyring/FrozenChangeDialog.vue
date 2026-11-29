<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { isAbort, supportsWebAuthn } from '@keyringjs/keyring/vue';
import CodeInput from '@keyringjs/ui-vue/components/CodeInput.vue';
import InputError from '@keyringjs/ui-vue/components/InputError.vue';
import { Button } from '@keyringjs/ui-vue/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@keyringjs/ui-vue/dialog';
import { report } from '@keyringjs/ui-vue/keyring/actions';
import {
    fieldError,
    type FrozenChange,
    keyFactors,
    type Proof,
    proveWithKey,
} from '@keyringjs/ui-vue/keyring/changes';
import { fullDate } from '@keyringjs/ui-vue/keyring/format';
import { Label } from '@keyringjs/ui-vue/label';
import { Spinner } from '@keyringjs/ui-vue/spinner';

/**
 * Says why Keyring refused a change to a sign-in method while the
 * account's sign-in methods are frozen, and until when. When a passkey or
 * security key the account has had a while can make it now (or, where the
 * app allows it, an authenticator app), it offers that, and makes the
 * change again with the proof.
 */
const props = defineProps<{ frozen: FrozenChange | null }>();

const emit = defineEmits<{ close: [] }>();

const keyLabels: Record<string, string> = {
    passkey: 'Use a passkey',
    'security-key': 'Use a security key',
};

const code = ref('');
const error = ref<string | null>(null);
const processing = ref(false);
const keys = computed(() =>
    props.frozen && supportsWebAuthn()
        ? keyFactors.filter((factor) =>
              props.frozen!.refused.skip.includes(factor),
          )
        : [],
);
const totp = computed(
    () => props.frozen?.refused.skip.includes('totp') ?? false,
);

// A code typed, and what was said about it, go when it closes.
watch(
    () => props.frozen,
    () => {
        code.value = '';
        error.value = null;
    },
);

async function prove(proof: () => Promise<Proof>) {
    const frozen = props.frozen;

    if (!frozen) {
        return;
    }

    processing.value = true;
    error.value = null;

    try {
        await frozen.retry(await proof());
        emit('close');
    } catch (failed) {
        const message = fieldError(failed, 'proof');

        if (message !== null) {
            error.value = message;
        } else if (!isAbort(failed)) {
            emit('close');
            report(failed);
        }
    } finally {
        processing.value = false;
    }
}

function proveWith(factor: string) {
    const change = props.frozen?.change;

    if (change) {
        void prove(() => proveWithKey(factor, change));
    }
}

function onOpenChange(open: boolean) {
    if (!open) {
        emit('close');
    }
}
</script>

<template>
    <Dialog :open="frozen !== null" @update:open="onOpenChange">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>This change is on hold</DialogTitle>
                <DialogDescription>{{
                    frozen?.refused.message
                }}</DialogDescription>
            </DialogHeader>

            <p v-if="frozen" class="text-sm text-muted-foreground">
                You can make it from
                <time :datetime="frozen.refused.until">{{
                    fullDate(frozen.refused.until)
                }}</time
                >{{
                    keys.length > 0 || totp
                        ? ', or now with a sign-in method you’ve had longer.'
                        : '.'
                }}
            </p>

            <form
                v-if="totp"
                id="frozen-proof"
                method="post"
                class="grid gap-2"
                @submit.prevent="prove(async () => ({ factor: 'totp', code }))"
            >
                <Label for="frozen-proof-code">
                    Code from your authenticator app
                </Label>
                <CodeInput
                    id="frozen-proof-code"
                    v-model="code"
                    :length="6"
                    :invalid="error !== null"
                    class="mt-1"
                />
            </form>

            <InputError :message="error" />

            <DialogFooter>
                <!-- Cancel beside a way to make it now, OK when there's only the wait. -->
                <Button type="button" variant="outline" @click="emit('close')">
                    {{ keys.length > 0 || totp ? 'Cancel' : 'OK' }}
                </Button>
                <Button
                    v-for="factor in keys"
                    :key="factor"
                    type="button"
                    :variant="totp ? 'outline' : 'default'"
                    :disabled="processing"
                    @click="proveWith(factor)"
                >
                    <Spinner v-if="processing && !totp" />
                    {{ keyLabels[factor] }}
                </Button>
                <Button
                    v-if="totp"
                    type="submit"
                    form="frozen-proof"
                    :disabled="processing || code.length !== 6"
                >
                    <Spinner v-if="processing" />
                    Confirm
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>
