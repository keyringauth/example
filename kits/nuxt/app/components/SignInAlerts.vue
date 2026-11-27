<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next';
import { Alert, AlertDescription, AlertTitle } from '@keyringjs/ui-vue/alert';
import { ago, alertText } from '@keyringjs/ui-vue/keyring/format';
import { NuxtLink } from '#components';
import { useSignInAlerts } from '~/keyring/notices';

/**
 * The "was this you?" banner, for the alerts of the sign in that brought
 * the user here. Shown once: the next page doesn't have them.
 */
const alerts = useSignInAlerts();
</script>

<template>
    <Alert v-if="alerts.length > 0" variant="destructive">
        <TriangleAlert />
        <AlertTitle>Was this you?</AlertTitle>
        <AlertDescription>
            <ul class="list-disc pl-4">
                <li v-for="alert in alerts" :key="`${alert.type}:${alert.at}`">
                    {{ alertText[alert.type] ?? alert.type }} ({{ alert.ip }},
                    {{ ago(alert.at) }})
                </li>
            </ul>
            <p class="mt-2">
                If not,
                <NuxtLink to="/settings/security" class="underline"
                    >check your devices and change your password</NuxtLink
                >.
            </p>
        </AlertDescription>
    </Alert>
</template>
