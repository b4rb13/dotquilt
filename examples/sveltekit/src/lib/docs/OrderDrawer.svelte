<script module lang="ts">
export interface Order {
  id: string;
  customer: string;
  total: string;
}
interface Details {
  address: string;
  items: string[];
}

// Orders opened before. Reading from here shows them at once.
const loaded = new Map<string, Details>();
</script>

<script lang="ts">
import { LoadingRegion, SkeletonText } from '@dotquilt/svelte';
import { onMount, untrack } from 'svelte';

let { order, onclose }: { order: Order; onclose(): void } = $props();

let dialog = $state<HTMLDialogElement>();
let details = $state(untrack(() => loaded.get(order.id)));
let failed = $state(false);
const request = new AbortController();

async function load() {
  failed = false;
  try {
    const response = await fetch(`/api/orders/${order.id}`, {
      signal: request.signal,
    });
    if (!response.ok) throw new Error(`Request failed: ${response.status}`);
    const answer: Details = await response.json();
    loaded.set(order.id, answer);
    details = answer;
  } catch {
    if (!request.signal.aborted) failed = true;
  }
}

onMount(() => {
  dialog?.showModal();
  if (!details) load();
  // Closing the drawer cancels its request.
  return () => request.abort();
});
</script>

<dialog
  bind:this={dialog}
  class="drawer"
  aria-labelledby="order-title"
  {onclose}
>
  <form method="dialog"><button type="submit">Close</button></form>
  <!-- The list already knows these, so they don't wait. -->
  <h1 id="order-title">{order.customer}</h1>
  <p>{order.total}</p>
  <!-- An error is there at once, without the handoff. -->
  <LoadingRegion
    aria-label="Order details"
    state={details || failed ? 'ready' : 'pending'}
    delay={150}
    timing={{ duration: failed ? 0 : 500 }}
  >
    {#snippet placeholder()}<SkeletonText lines={4} />{/snippet}
    {#if failed}
      <p role="alert">
        We couldn’t load this order.
        <button type="button" onclick={load}>Try again</button>
      </p>
    {/if}
    {#if details}
      <p>{details.address}</p>
      <ul>
        {#each details.items as item (item)}
          <li>{item}</li>
        {/each}
      </ul>
    {/if}
  </LoadingRegion>
</dialog>
