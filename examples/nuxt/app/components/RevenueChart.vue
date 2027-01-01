<script setup lang="ts">
import { ChartLoader, LoadingRegion } from '@dotquilt/vue';
import { computed, onMounted, onUnmounted, ref } from 'vue';

/** An SVG line through the values, in a box of 320 × 160. */
function linePath(values: readonly number[]) {
  const top = Math.max(...values) * 1.15;
  return values
    .map((value, i) => {
      const x = (i / Math.max(1, values.length - 1)) * 320;
      const y = 160 - (value / top) * 160;
      return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
}

const series = ref<number[] | null>(null);
const request = new AbortController();
onMounted(() => {
  $fetch<{ series: number[] }>('/api/revenue', { signal: request.signal })
    .then((body) => {
      series.value = body.series;
    })
    .catch(() => {});
});
onUnmounted(() => request.abort());

const path = computed(() => (series.value ? linePath(series.value) : ''));
</script>

<template>
  <LoadingRegion
    aria-label="Revenue by month"
    :state="series ? 'ready' : 'pending'"
  >
    <template #placeholder>
      <ChartLoader variant="line" target=".line" style="height: 160px" />
    </template>
    <svg
      v-if="series"
      viewBox="0 0 320 160"
      preserveAspectRatio="none"
      style="display: block; width: 100%; height: 160px"
      role="img"
      aria-label="Revenue by month"
    >
      <path
        class="line"
        :d="path"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        vector-effect="non-scaling-stroke"
      />
    </svg>
  </LoadingRegion>
</template>
