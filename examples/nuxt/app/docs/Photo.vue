<script setup lang="ts">
import { LoadingRegion, SkeletonBlock } from '@dotquilt/vue';
import { computed, onMounted, ref, useTemplateRef } from 'vue';

/** A photo that keeps its placeholder until the file is there. */
const props = defineProps<{ src?: string; alt?: string }>();

// The address goes with the answer, so a new photo starts over.
const answer = ref<{ src?: string; failed: boolean }>();
const settled = computed(() => !!props.src && answer.value?.src === props.src);
const failed = computed(() => settled.value && !!answer.value?.failed);
const image = useTemplateRef('image');

function settle(failed: boolean) {
  answer.value = { src: props.src, failed };
}

// In HTML from a server it can finish before Vue listens.
onMounted(() => {
  if (image.value?.complete) settle(!image.value.naturalWidth);
});
</script>

<template>
  <!-- With a delay, a photo the browser already has shows no placeholder. -->
  <LoadingRegion
    :aria-label="alt ?? 'Photo'"
    :state="settled ? 'ready' : 'pending'"
    :timing="failed ? { duration: 0 } : undefined"
    :delay="150"
  >
    <template #placeholder>
      <SkeletonBlock class="photo" />
    </template>
    <p v-if="failed" class="photo missing">No photo</p>
    <img
      v-else-if="src"
      ref="image"
      class="photo"
      :src="src"
      :alt="alt ?? ''"
      width="600"
      height="400"
      loading="lazy"
      @load="settle(false)"
      @error="settle(true)"
    />
  </LoadingRegion>
</template>
