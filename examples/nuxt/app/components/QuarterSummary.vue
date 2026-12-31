<script setup lang="ts">
import { LoadingRegion, SkeletonText } from '@dotquilt/vue';
import { onMounted, ref } from 'vue';

const text = ref<string>();

onMounted(() => {
  fetch('/api/summary')
    .then((response) => (response.ok ? response.json() : Promise.reject()))
    .then((summary) => (text.value = summary.text))
    .catch(() => (text.value = 'The summary couldn’t be loaded.'));
});
</script>

<template>
  <LoadingRegion :state="text ? 'ready' : 'pending'" aria-label="Quarterly summary">
    <template #placeholder>
      <SkeletonText :lines="3" />
    </template>
    <p>{{ text }}</p>
  </LoadingRegion>
</template>
