<script setup lang="ts">
// A page whose first loader arrives on a click. `?served` puts it in the
// server's HTML; tests/nuxt.
import { LoadingRegion, SkeletonText } from '@dotquilt/vue';

const open = ref(useRoute().query.served !== undefined);
</script>

<template>
  <h1>Late</h1>
  <button type="button" @click="open = true">Open</button>
  <LoadingRegion v-if="open" state="pending" :delay="60000" aria-label="Details">
    <template #placeholder><SkeletonText :lines="2" /></template>
  </LoadingRegion>
</template>
