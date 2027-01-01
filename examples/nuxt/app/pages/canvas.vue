<script setup lang="ts">
// The Chart.js guide's Vue example, with its answer on a button; tests/nuxt.
import { ref } from 'vue';
import ChartJsLine from '~/docs/ChartJsLine.vue';

const data = ref<{ month: string; revenue: number }[]>();
const answer = () =>
  setTimeout(() => {
    data.value = [18, 26, 22, 35, 31, 48].map((revenue, i) => ({
      month: `M${i + 1}`,
      revenue,
    }));
  }, 50);
</script>

<template>
  <h1>Chart.js</h1>
  <button @click="answer">Answer</button>
  <ChartJsLine :data="data" />
</template>
