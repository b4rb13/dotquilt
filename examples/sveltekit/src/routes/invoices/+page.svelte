<script lang="ts">
import { AwaitRegion, TableLoader } from '@dotquilt/svelte';
import type { TableColumn } from 'dotquilt/table';

let { data } = $props();

const columns: readonly TableColumn[] = [
  { kind: 'number' },
  { kind: 'text', width: 2 },
  { kind: 'number' },
];
</script>

<h1>Invoices</h1>
<!-- A new page or order keeps the scroll position and the focus. -->
<section data-sveltekit-reset="false">
<!-- `keep`: these rows stay until the next ones are there. -->
<AwaitRegion promise={data.rows} keep aria-label="Invoices">
  {#snippet placeholder()}
    <TableLoader rows={5} rowHeight={33} {columns} />
  {/snippet}
  {#snippet failed()}
    <p role="alert">We couldn't load invoices. Try again later.</p>
  {/snippet}
  {#snippet children(rows)}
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
  {/snippet}
</AwaitRegion>
<nav aria-label="Invoice pages">
  {#each [1, 2, 3] as page (page)}
    <a
      href="?sort={data.sort}&page={page}"
      aria-current={page === data.page ? 'page' : undefined}>Page {page}</a
    >
  {/each}
</nav>
</section>
