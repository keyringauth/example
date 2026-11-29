<script setup lang="ts">
import ChallengePage from '~/keyring/ChallengePage.vue';
import { usePageTitle } from '~/lib/page';

/**
 * Step-up: a 423 from any request comes here with ?redirect= set to the
 * page it came from, and confirming goes back there.
 */
usePageTitle('Confirm it’s you');
</script>

<template>
    <ChallengePage purpose="confirm" />
</template>
