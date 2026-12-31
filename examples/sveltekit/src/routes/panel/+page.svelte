<script lang="ts">
// The dashboard guide's panel, with each answer on a button; tests/sveltekit.
import { TableLoader } from '@dotquilt/svelte';
import Panel from '#lib/docs/Panel.svelte';

let data = $state<string[]>();
let loading = $state(true);
let failed = $state(false);
const load = () => {
  loading = true;
  failed = false;
};
const settle = (answer: string[] | undefined, failure = false) => {
  loading = false;
  failed = failure;
  if (answer) data = answer;
};
</script>

<h1>Panel</h1>
<button onclick={load}>Load</button>
<button onclick={() => settle(['Globex'])}>Answer</button>
<button onclick={() => settle([])}>Nothing</button>
<button onclick={() => settle(undefined, true)}>Fail</button>
<Panel label="Invoices" empty="No invoices yet." {data} {loading} {failed} retry={load}>
  {#snippet placeholder()}<TableLoader rows={2} rowHeight={40} />{/snippet}
  {#snippet children(names)}
    <table><tbody>{#each names as name (name)}<tr><td>{name}</td></tr>{/each}</tbody></table>
  {/snippet}
</Panel>
