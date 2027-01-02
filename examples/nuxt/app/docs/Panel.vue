<script setup lang="ts" generic="T">
import { LoadingRegion } from '@dotquilt/vue';
import { computed, ref } from 'vue';

/** A dashboard panel that loads, refreshes, comes back empty or fails. */
const props = defineProps<{
  label: string;
  /** The latest rows, once there are any. */
  data?: T[] | undefined;
  loading: boolean;
  failed?: boolean;
  empty: string;
}>();
const emit = defineEmits<{ retry: [] }>();
defineSlots<{
  default(props: { data: T[] }): unknown;
  placeholder(): unknown;
}>();

/** First load, a refresh over data already on screen, or settled. */
const state = computed(() => {
  if (!props.loading) return 'ready';
  return props.data === undefined ? 'pending' : 'refreshing';
});

const heading = ref<HTMLElement>();
function tryAgain() {
  // The button is about to go: keep a keyboard user's place.
  heading.value?.focus();
  emit('retry');
}
</script>

<template>
  <section>
    <h2 ref="heading" tabindex="-1">{{ label }}</h2>
    <!-- An error or an empty answer isn't a reveal: swap at once. -->
    <LoadingRegion
      :aria-label="label"
      :state="state"
      :delay="150"
      :min-display="500"
      :timing="failed || !data?.length ? { duration: 0 } : undefined"
    >
      <template #placeholder><slot name="placeholder" /></template>
      <slot v-if="data?.length" :data="data" />
      <p v-else-if="data">{{ empty }}</p>
    </LoadingRegion>
    <p v-if="failed" role="alert">
      Couldn’t load this.
      <button type="button" @click="tryAgain">Try again</button>
    </p>
  </section>
</template>
