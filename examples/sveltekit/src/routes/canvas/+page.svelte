<script lang="ts">
// The Chart.js guide's Svelte example, with its answer on a button;
// tests/sveltekit.
import ChartJsLine from '#lib/docs/ChartJsLine.svelte';

let data = $state<{ month: string; revenue: number }[]>();
const answer = () =>
  setTimeout(() => {
    data = [18, 26, 22, 35, 31, 48].map((revenue, i) => ({
      month: `M${i + 1}`,
      revenue,
    }));
  }, 50);
</script>

<h1>Chart.js</h1>
<button onclick={answer}>Answer</button>
<ChartJsLine {data} />
