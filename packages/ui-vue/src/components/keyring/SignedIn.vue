<script setup lang="ts">
import { LogOut } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import { endOtherSessions, type Session } from '@keyringjs/keyring/vue';
import Devices, {
    type DeviceRow,
} from '@keyringjs/ui-vue/components/keyring/Devices.vue';
import Sessions from '@keyringjs/ui-vue/components/keyring/Sessions.vue';
import { Button } from '@keyringjs/ui-vue/button';
import {
    InsetCard,
    InsetCardDescription,
    InsetCardHeader,
    InsetCardTitle,
} from '@keyringjs/ui-vue/inset-card';
import { run } from '@keyringjs/ui-vue/keyring/actions';
import { Spinner } from '@keyringjs/ui-vue/spinner';

/**
 * Where the account is signed in: its devices, and the sessions on them.
 * "Sign out everywhere else" is DELETE /user/sessions, which ends every
 * session but this one, stops trusting the other devices and cancels a
 * pending email change. DELETE /user/devices does the same.
 */
const props = defineProps<{
    devices: DeviceRow[];
    sessions: Session[];
}>();

const signingOut = ref(false);
// Other devices stay listed once their sessions end. Only one that's still
// signed in, or trusted, has anything left to sign out.
const elsewhere = computed(
    () =>
        props.sessions.some((session) => !session.current) ||
        props.devices.some(
            (device) =>
                !device.current && (device.sessions > 0 || device.trusted),
        ),
);
const locations = computed(() =>
    Object.fromEntries(
        props.devices.map((device) => [device.id, device.location]),
    ),
);

async function signOutEverywhereElse() {
    signingOut.value = true;
    await run(() => endOtherSessions());
    signingOut.value = false;
}
</script>

<template>
    <InsetCard aria-labelledby="signed-in">
        <InsetCardHeader>
            <div>
                <InsetCardTitle id="signed-in">
                    Where you’re signed in
                </InsetCardTitle>
                <InsetCardDescription>
                    {{
                        elsewhere
                            ? 'If you see something you don’t recognise, sign out everywhere else and change your password.'
                            : 'Only here, in this browser.'
                    }}
                </InsetCardDescription>
            </div>

            <Button
                v-if="elsewhere"
                variant="outline"
                size="sm"
                class="shrink-0 self-start"
                :disabled="signingOut"
                @click="signOutEverywhereElse()"
            >
                <Spinner v-if="signingOut" />
                <LogOut v-else />
                Sign out everywhere else
            </Button>
        </InsetCardHeader>

        <Devices :devices="devices" />

        <Sessions :sessions="sessions" :locations="locations" />
    </InsetCard>
</template>
