<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next';
import { Button } from '@keyringjs/ui-vue/button';
import AppLogoMark from '@keyringjs/ui-vue/components/AppLogoMark.vue';
import { NuxtLink } from '#components';
import { useShared } from '~/lib/me';
import { usePageTitle } from '~/lib/page';

const shared = useShared();

usePageTitle('Welcome');
</script>

<template>
    <div class="min-h-svh bg-ground text-foreground">
        <header
            class="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6"
        >
            <NuxtLink
                to="/"
                class="flex items-center gap-2.5 rounded-lg text-[15px] font-medium outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
            >
                <AppLogoMark />
                {{ shared.name }}
            </NuxtLink>

            <nav class="flex items-center gap-2">
                <Button
                    v-if="shared.auth.user"
                    as-child
                    variant="outline"
                    size="sm"
                >
                    <NuxtLink to="/dashboard">Dashboard</NuxtLink>
                </Button>
                <template v-else>
                    <Button as-child variant="ghost" size="sm">
                        <NuxtLink to="/login">Log in</NuxtLink>
                    </Button>
                    <Button as-child variant="outline" size="sm">
                        <NuxtLink to="/register">Register</NuxtLink>
                    </Button>
                </template>
            </nav>
        </header>

        <main
            class="mx-auto w-full max-w-5xl space-y-12 px-4 pt-4 pb-16 sm:px-6 lg:pt-8"
        >
            <section
                class="overflow-hidden rounded-2xl bg-card bg-wash shadow-card"
            >
                <div class="max-w-2xl space-y-5 px-6 py-10 sm:px-10 sm:py-14">
                    <h1
                        class="text-3xl font-medium tracking-[-0.02em] sm:text-[2.75rem] sm:leading-[1.1]"
                    >
                        Let’s get started
                    </h1>
                    <p class="text-base text-muted-foreground sm:text-lg">
                        Sign in with a password or a passkey, add a second
                        factor, and see where you’re signed in from Settings
                        <ChevronRight
                            role="img"
                            aria-label="then"
                            class="inline size-[1em] align-[-0.125em]"
                        />
                        Security.
                    </p>
                    <div class="flex flex-wrap gap-3 pt-1">
                        <Button v-if="shared.auth.user" as-child>
                            <NuxtLink to="/dashboard">
                                Go to the dashboard
                            </NuxtLink>
                        </Button>
                        <template v-else>
                            <Button as-child>
                                <NuxtLink to="/login">Log in</NuxtLink>
                            </Button>
                            <Button as-child variant="outline">
                                <NuxtLink to="/register">Register</NuxtLink>
                            </Button>
                        </template>
                    </div>
                </div>
            </section>
        </main>
    </div>
</template>
