<script lang="ts">
import { ChartLoader, LoadingRegion } from '@dotquilt/svelte';
import {
  CategoryScale,
  Chart,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
} from 'chart.js';
import { lineTarget } from './chartjs-target';

Chart.register(
  CategoryScale,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
);

/** Leave `data` out while it loads. */
let { data }: { data?: { month: string; revenue: number }[] } = $props();

let chart: Chart<'line'> | undefined;

// Draws on the canvas when it appears, and again when `data` changes.
function draw(canvas: HTMLCanvasElement) {
  if (!data) return;
  chart = new Chart(canvas, {
    type: 'line',
    data: {
      labels: data.map((row) => row.month),
      datasets: [
        { data: data.map((row) => row.revenue), borderColor: '#0f766e' },
      ],
    },
    options: { animation: false, maintainAspectRatio: false },
  });
  return () => {
    chart?.destroy();
    chart = undefined;
  };
}
</script>

<LoadingRegion
  aria-label="Revenue by month"
  state={data ? 'ready' : 'pending'}
>
  {#snippet placeholder()}
    <ChartLoader
      targetProvider={() => lineTarget(chart)}
      style="height: 240px"
    />
  {/snippet}
  {#if data}
    <div
      role="img"
      aria-label="Revenue by month"
      style="position: relative; height: 240px"
    >
      <canvas {@attach draw}></canvas>
    </div>
  {/if}
</LoadingRegion>
