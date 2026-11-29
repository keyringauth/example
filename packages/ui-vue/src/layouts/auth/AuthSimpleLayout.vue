<script setup lang="ts">
import { Link, usePage } from '@keyringjs/ui-vue/adapter';
import AppLogoMark from '@keyringjs/ui-vue/components/AppLogoMark.vue';
import { home } from '@keyringjs/ui-vue/routes';

/**
 * entity/ui's sign-in screen: a soft blue backdrop, the logo and name above
 * a raised card. Pages that draw their own heading (the challenge) leave
 * the title out.
 */
defineProps<{ title?: string; description?: string }>();

const page = usePage();
</script>

<template>
    <div
        class="flex min-h-svh flex-col items-center justify-center bg-auth-backdrop px-4 py-10 sm:px-6"
    >
        <div class="flex w-full max-w-[400px] flex-col gap-6">
            <Link
                :href="home()"
                class="flex items-center gap-2.5 self-center rounded-lg text-[15px] font-medium outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
            >
                <AppLogoMark />
                {{ page.props.name }}
            </Link>

            <main
                class="rounded-2xl bg-card p-6 text-card-foreground shadow-dialog sm:p-8"
            >
                <div v-if="title" class="mb-6 space-y-1.5 text-center">
                    <h1 class="text-xl font-medium tracking-tight">
                        {{ title }}
                    </h1>
                    <p
                        v-if="description"
                        class="text-sm text-balance text-muted-foreground"
                    >
                        {{ description }}
                    </p>
                </div>
                <slot />
            </main>
        </div>
    </div>
</template>
