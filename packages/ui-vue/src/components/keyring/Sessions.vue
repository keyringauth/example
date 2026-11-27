<script setup lang="ts">
import { MonitorSmartphone } from 'lucide-vue-next';
import { h, ref } from 'vue';
import {
    endSession,
    KeyringRequestError,
    type Session,
} from '@keyringjs/keyring/vue';
import { router } from '@keyringjs/ui-vue/adapter';
import RowIcon from '@keyringjs/ui-vue/components/keyring/RowIcon.vue';
import { Badge } from '@keyringjs/ui-vue/badge';
import { Button } from '@keyringjs/ui-vue/button';
import {
    InsetCardDescription,
    InsetCardList,
    InsetCardTitle,
} from '@keyringjs/ui-vue/inset-card';
import { run } from '@keyringjs/ui-vue/keyring/actions';
import { Address, Ago, Details } from '@keyringjs/ui-vue/keyring/details';
import { place, type Place } from '@keyringjs/ui-vue/keyring/format';
import { login } from '@keyringjs/ui-vue/routes';
import { Spinner } from '@keyringjs/ui-vue/spinner';

/**
 * Every session the account could still carry on, straight from Keyring's
 * registry (GET /user/sessions gives the same list). A device is a browser;
 * a session is one sign in on it, so a browser signed in twice shows twice
 * here, and so does a session with no device.
 *
 * Each `id` is a handle that only DELETE /user/sessions/{id} accepts, and it
 * changes when a session moves to a new record, so the list is reloaded
 * after every change.
 */
const props = defineProps<{
    sessions: Session[];
    /** Where each device was last seen, by its ID. */
    locations: Record<string, Place>;
}>();

const ending = ref<string | null>(null);

async function end(session: Session) {
    ending.value = session.id;

    const ended = await run(
        () =>
            endSession(session.id).catch((error: unknown) => {
                // A handle from a list that's been open a while: the
                // session ended or moved on. The reload shows what's left.
                if (
                    error instanceof KeyringRequestError &&
                    error.status === 404
                ) {
                    return null;
                }

                throw error;
            }),
        {
            // Ending this session is signing out, so there's no page left
            // to reload or show a message on.
            success: session.current ? false : undefined,
            reload: !session.current,
        },
    );

    ending.value = null;

    if (ended !== null && session.current) {
        router.visit(login());
    }
}

function parts(session: Session) {
    return [
        place(session.device ? props.locations[session.device] : null),
        session.ip && h(Address, { ip: session.ip }),
        h(Ago, { prefix: 'signed in', at: session.signedInAt }),
        h(Ago, { prefix: 'active', at: session.lastActiveAt }),
    ];
}
</script>

<template>
    <div class="flex flex-col gap-1">
        <div class="px-3 pt-2 pb-1">
            <InsetCardTitle as="h3">Sessions</InsetCardTitle>
            <InsetCardDescription>
                Each time your account is signed in. A session ends after two
                hours unused, or 14 days away with “Remember me”, and 30 days
                after it signed in.
            </InsetCardDescription>
        </div>

        <InsetCardList>
            <li
                v-for="session in sessions"
                :key="session.id"
                class="flex items-center gap-3 px-4 py-3"
            >
                <RowIcon :icon="MonitorSmartphone" />
                <div class="min-w-0 flex-1">
                    <p
                        class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium"
                    >
                        <span class="truncate">
                            {{ session.name ?? 'Unknown browser' }}
                        </span>
                        <Badge v-if="session.current">This session</Badge>
                        <Badge v-if="session.remembered" variant="secondary">
                            Remembered
                        </Badge>
                    </p>
                    <p class="text-xs text-muted-foreground">
                        <Details :parts="parts(session)" />
                    </p>
                </div>
                <Button
                    variant="secondary"
                    size="sm"
                    :disabled="ending !== null"
                    @click="end(session)"
                >
                    <Spinner v-if="ending === session.id" />
                    {{ session.current ? 'Sign out' : 'End session' }}
                </Button>
            </li>
        </InsetCardList>
    </div>
</template>
