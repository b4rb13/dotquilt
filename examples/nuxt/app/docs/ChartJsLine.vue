<script setup lang="ts">
import { ChartLoader, LoadingRegion } from '@dotquilt/vue';
import {
  CategoryScale,
  Chart as ChartJs,
  LinearScale,
  LineElement,
  PointElement,
} from 'chart.js';
import { computed, ref } from 'vue';
import { Line } from 'vue-chartjs';
import { lineTarget } from './chartjs-target';

ChartJs.register(CategoryScale, LinearScale, LineElement, PointElement);

const props = defineProps<{
  /** Leave it out while it loads. */
  data?: { month: string; revenue: number }[] | undefined;
}>();

const line = ref<{ chart: ChartJs<'line'> | null }>();
const chartData = computed(() => ({
  labels: props.data?.map((row) => row.month) ?? [],
  datasets: [
    {
      data: props.data?.map((row) => row.revenue) ?? [],
      borderColor: '#0f766e',
    },
  ],
}));
const options = { animation: false, maintainAspectRatio: false } as const;
</script>

<template>
  <LoadingRegion
    aria-label="Revenue by month"
    :state="data ? 'ready' : 'pending'"
  >
    <template #placeholder>
      <ChartLoader
        :target-provider="() => lineTarget(line?.chart)"
        style="height: 240px"
      />
    </template>
    <div v-if="data" style="position: relative; height: 240px">
      <Line
        ref="line"
        :data="chartData"
        :options="options"
        aria-label="Revenue by month"
      />
    </div>
  </LoadingRegion>
</template>
