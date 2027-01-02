<script setup lang="ts">
// A page whose first loaders arrive on a click. `?served` puts them in the
// server's HTML; tests/nuxt.
import { LoadingRegion, SkeletonText, TextLoader } from '@dotquilt/vue';

const open = ref(useRoute().query.served !== undefined);
</script>

<template>
  <h1>Late</h1>
  <button type="button" @click="open = true">Open</button>
  <TextLoader v-if="open" state="pending" :delay="60000" aria-label="Total" mask="$00,000" />
  <LoadingRegion v-if="open" state="pending" :delay="60000" aria-label="Details">
    <template #placeholder><SkeletonText :lines="2" /></template>
  </LoadingRegion>
</template>
