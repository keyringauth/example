<script setup lang="ts">
import ChallengePage from '~/keyring/ChallengePage.vue';
import { usePageTitle } from '~/lib/page';

usePageTitle('Verify it’s you');
</script>

<template>
    <ChallengePage purpose="login" />
</template>
