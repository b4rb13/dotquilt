<script lang="ts">
import OrderDrawer, { type Order } from './OrderDrawer.svelte';

let { orders }: { orders: Order[] } = $props();
let open = $state<Order>();
</script>

<ul>
  {#each orders as order (order.id)}
    <li>
      <button type="button" onclick={() => (open = order)}>
        {order.customer}
      </button>
    </li>
  {/each}
</ul>
<!-- The key gives every order a drawer, and a first load, of its own. -->
{#key open?.id}
  {#if open}
    <OrderDrawer order={open} onclose={() => (open = undefined)} />
  {/if}
{/key}
