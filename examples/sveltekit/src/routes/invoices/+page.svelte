<script lang="ts">
import { LoadingRegion, TableLoader } from '@dotquilt/svelte';
import type { TableColumn } from 'dotquilt/table';

let { data } = $props();

const columns: readonly TableColumn[] = [
  { kind: 'number' },
  { kind: 'text', width: 2 },
  { kind: 'number' },
];

// The rows on screen: the last page that arrived.
let rows = $state.raw<Awaited<typeof data.rows>>();
let waiting = $state(true);
let failed = $state(false);

$effect(() => {
  let current = true;
  waiting = true;
  failed = false;
  data.rows
    .then((answer) => {
      if (current) rows = answer;
    })
    .catch(() => {
      if (current) failed = true;
    })
    .finally(() => {
      if (current) waiting = false;
    });
  return () => {
    current = false;
  };
});
</script>

<h1>Invoices</h1>
<!-- A new page or order keeps the scroll position and the focus. -->
<section data-sveltekit-reset="false">
<LoadingRegion
  aria-label="Invoices"
  state={!waiting ? 'ready' : rows ? 'refreshing' : 'pending'}
  timing={failed ? { duration: 0 } : undefined}
>
  {#snippet placeholder()}
    <TableLoader rows={5} rowHeight={33} {columns} />
  {/snippet}
  {#if failed}
    <p role="alert">We couldn't load invoices. Try again later.</p>
  {/if}
  {#if rows}
    <table class="invoices">
      <thead>
        <tr>
          <th aria-sort={data.sort === 'id' ? 'ascending' : undefined}>
            <a href="?sort=id">Number</a>
          </th>
          <th>Customer</th>
          <th aria-sort={data.sort === 'amount' ? 'ascending' : undefined}>
            <a href="?sort=amount">Amount</a>
          </th>
        </tr>
      </thead>
      <tbody>
        {#each rows as invoice (invoice.id)}
          <tr>
            <td>{invoice.id}</td>
            <td>{invoice.customer}</td>
            <td>${invoice.amount}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
</LoadingRegion>
<nav aria-label="Invoice pages">
  {#each [1, 2, 3] as page (page)}
    <a
      href="?sort={data.sort}&page={page}"
      aria-current={page === data.page ? 'page' : undefined}>Page {page}</a
    >
  {/each}
</nav>
</section>
