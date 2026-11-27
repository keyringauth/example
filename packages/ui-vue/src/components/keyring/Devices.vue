<script lang="ts">
import type { Place } from '@keyringjs/ui-vue/keyring/format';

export type DeviceRow = {
    id: string;
    name: string | null;
    description: string;
    ip: string | null;
    /** Empty until the app has a locator (KEYRING_LOCATOR). */
    location: Place;
    lastActiveAt: string | null;
    trusted: boolean;
    current: boolean;
    sessions: number;
};
</script>

<script setup lang="ts">
import { Laptop } from 'lucide-vue-next';
import { h } from 'vue';
import { router } from '@keyringjs/ui-vue/adapter';
import RowIcon from '@keyringjs/ui-vue/components/keyring/RowIcon.vue';
import { Badge } from '@keyringjs/ui-vue/badge';
import { Button } from '@keyringjs/ui-vue/button';
import {
    InsetCardDescription,
    InsetCardList,
    InsetCardTitle,
} from '@keyringjs/ui-vue/inset-card';
import { Address, Ago, Details } from '@keyringjs/ui-vue/keyring/details';
import { place } from '@keyringjs/ui-vue/keyring/format';

/**
 * Browsers that have signed in to the account. Signing one out is a DELETE
 * to Keyring's route, which answers with a status and stays here.
 */
defineProps<{ devices: DeviceRow[] }>();

function parts(device: DeviceRow) {
    return [
        place(device.location),
        device.ip && h(Address, { ip: device.ip }),
        h(Ago, { prefix: 'active', at: device.lastActiveAt }),
    ];
}
</script>

<template>
    <div class="flex flex-col gap-1">
        <div class="px-3 pt-2 pb-1">
            <InsetCardTitle as="h3">Devices</InsetCardTitle>
            <InsetCardDescription>
                Browsers that have signed in. Signing one out ends every session
                on it.
            </InsetCardDescription>
        </div>

        <InsetCardList>
            <li
                v-for="device in devices"
                :key="device.id"
                class="flex items-center gap-3 px-4 py-3"
            >
                <RowIcon :icon="Laptop" />
                <div class="min-w-0 flex-1">
                    <p
                        class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium"
                    >
                        <span class="truncate">
                            {{ device.name ?? device.description }}
                        </span>
                        <Badge v-if="device.current">This device</Badge>
                        <Badge v-if="device.trusted" variant="success">
                            Trusted
                        </Badge>
                    </p>
                    <p class="text-xs text-muted-foreground">
                        <Details :parts="parts(device)" />
                    </p>
                </div>
                <Button
                    v-if="!device.current"
                    variant="secondary"
                    size="sm"
                    @click="
                        router.delete(`/user/devices/${device.id}`, {
                            preserveScroll: true,
                        })
                    "
                >
                    Sign out
                </Button>
            </li>
        </InsetCardList>
    </div>
</template>
