<script setup lang="ts">
import { computed, ref } from 'vue';
import { confirmEnrollment } from '@keyringjs/keyring/vue';
import CodeInput from '@keyringjs/ui-vue/components/CodeInput.vue';
import type { Pending } from '@keyringjs/ui-vue/components/keyring/SignInMethods.vue';
import { Button } from '@keyringjs/ui-vue/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@keyringjs/ui-vue/dialog';
import { run } from '@keyringjs/ui-vue/keyring/actions';
import { Label } from '@keyringjs/ui-vue/label';
import { Spinner } from '@keyringjs/ui-vue/spinner';

/**
 * The second half of adding an authenticator app or email codes: show the QR
 * code (or say a code was sent), then confirm with a code.
 */
const props = defineProps<{
    pending: Pending;
    signOutOthers: boolean;
}>();

const emit = defineEmits<{
    done: [recoveryCodes: string[] | null, continueTo?: string];
}>();

const code = ref('');
const processing = ref(false);
const isTotp = computed(() => props.pending?.factor === 'totp');
// Keyring says how long an emailed code is; authenticator apps show six digits.
const codeLength = computed(() =>
    isTotp.value ? 6 : Number(props.pending?.enrollment.length ?? 8),
);

async function confirm() {
    const pending = props.pending;

    if (!pending) {
        return;
    }

    processing.value = true;
    const result = await run(
        () =>
            confirmEnrollment(pending.factor, pending.enrollment, {
                code: code.value,
                sign_out_others: props.signOutOthers,
            }),
        { reload: false },
    );
    processing.value = false;

    if (result) {
        code.value = '';
        emit('done', result.recoveryCodes ?? null, result.continue);
    }
}

function onOpenChange(open: boolean) {
    if (!open) {
        emit('done', null);
    }
}
</script>

<template>
    <Dialog :open="pending !== null" @update:open="onOpenChange">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>
                    {{
                        isTotp ? 'Add an authenticator app' : 'Add email codes'
                    }}
                </DialogTitle>
                <DialogDescription>
                    {{
                        isTotp
                            ? 'Scan the QR code with your authenticator app, then enter the code it shows.'
                            : 'We emailed you a code. Enter it to finish. From then on, signing in asks for a code from your email after your password. That’s an extra step, not a second factor: add an authenticator app, a passkey or a security key for one.'
                    }}
                </DialogDescription>
            </DialogHeader>

            <div
                v-if="isTotp && pending"
                class="grid justify-items-center gap-3"
            >
                <!--
                    The QR code is an SVG string Keyring builds on the server
                    with BaconQrCode, which writes only its own path markup
                    from the otpauth URI, so it's safe to render as it is:
                    nothing a user typed goes in raw.
                -->
                <div
                    class="rounded-lg bg-white p-3 shadow-raised"
                    v-html="pending.enrollment.qr"
                />
                <code
                    class="rounded-md bg-muted px-2 py-1 font-mono text-xs break-all"
                    >{{ pending.enrollment.secret }}</code
                >
            </div>

            <form
                id="confirm-code"
                method="post"
                class="grid gap-2"
                @submit.prevent="confirm()"
            >
                <Label for="enroll-code">Code</Label>
                <CodeInput
                    id="enroll-code"
                    v-model="code"
                    :length="codeLength"
                    class="mt-1"
                    autofocus
                />
            </form>

            <DialogFooter>
                <Button
                    type="submit"
                    form="confirm-code"
                    :disabled="processing || code.length !== codeLength"
                >
                    <Spinner v-if="processing" />
                    Confirm
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>
