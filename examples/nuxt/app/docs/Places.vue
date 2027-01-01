<script setup lang="ts">
import { LoadingRegion, SkeletonText } from '@dotquilt/vue';
import { onMounted, onUnmounted, ref } from 'vue';
import Photo from './Photo.vue';

interface Place {
  id: string;
  name: string;
  photo: string;
}

const places = ref<(Place | undefined)[]>([undefined, undefined, undefined]);
const request = new AbortController();

onMounted(async () => {
  const response = await fetch('/api/places', { signal: request.signal });
  places.value = await response.json();
});
onUnmounted(() => request.abort());
</script>

<template>
  <div class="places">
    <!-- The name hands over with the data, each photo when it is there. The
         key stays the same, so a placeholder turns into its place. -->
    <div v-for="(place, index) in places" :key="index" class="place">
      <Photo :src="place?.photo" :alt="place?.name" />
      <LoadingRegion
        :aria-label="place?.name ?? 'Place'"
        :state="place ? 'ready' : 'pending'"
      >
        <template #placeholder><SkeletonText :lines="1" /></template>
        <p>{{ place?.name }}</p>
      </LoadingRegion>
    </div>
  </div>
</template>
