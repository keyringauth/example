<script setup lang="ts">
import { usePage } from '@keyringjs/ui-vue/adapter';
import AppLogoMark from '@keyringjs/ui-vue/components/AppLogoMark.vue';

const page = usePage();
</script>

<template>
    <AppLogoMark class="size-7 rounded-md" />
    <div class="ml-0.5 grid flex-1 text-left text-sm">
        <span class="truncate leading-tight font-medium text-foreground">
            {{ page.props.name }}
        </span>
    </div>
</template>
