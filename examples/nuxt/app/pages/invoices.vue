<script setup lang="ts">
import { LoadingRegion, TableLoader } from '@dotquilt/vue';
import type { TableColumn } from 'dotquilt/table';

interface Invoice {
  id: number;
  customer: string;
  amount: number;
}

const columns: TableColumn[] = [
  { kind: 'number' },
  { kind: 'text', width: 2 },
  { kind: 'number' },
];
const route = useRoute();
const page = computed(() => Number(route.query.page) || 1);
const sort = computed(() => (route.query.sort === 'amount' ? 'amount' : 'id'));

// A new page or order asks again. Nuxt keeps the old rows until then.
const { data: rows, status } = useFetch<Invoice[]>('/api/ledger', {
  query: { page, sort },
  lazy: true,
  server: false,
});
const state = computed(() => {
  if (status.value === 'error') return 'ready';
  if (!rows.value) return 'pending';
  return status.value === 'pending' ? 'refreshing' : 'ready';
});
</script>

<template>
  <h1>Invoices</h1>
  <LoadingRegion
    aria-label="Invoices"
    :state="state"
    :timing="status === 'error' ? { duration: 0 } : undefined"
  >
    <template #placeholder>
      <TableLoader :rows="5" :row-height="33" :columns="columns" />
    </template>
    <p v-if="status === 'error'" role="alert">
      We couldn't load invoices. Try again later.
    </p>
    <table v-else-if="rows" class="invoices">
      <thead>
        <tr>
          <th :aria-sort="sort === 'id' ? 'ascending' : undefined">
            <NuxtLink :to="{ query: { sort: 'id' } }">Number</NuxtLink>
          </th>
          <th>Customer</th>
          <th :aria-sort="sort === 'amount' ? 'ascending' : undefined">
            <NuxtLink :to="{ query: { sort: 'amount' } }">Amount</NuxtLink>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="invoice in rows" :key="invoice.id">
          <td>{{ invoice.id }}</td>
          <td>{{ invoice.customer }}</td>
          <td>${{ invoice.amount }}</td>
        </tr>
      </tbody>
    </table>
  </LoadingRegion>
  <nav aria-label="Invoice pages">
    <NuxtLink
      v-for="to in 3"
      :key="to"
      :to="{ query: { sort, page: to } }"
      :aria-current="to === page ? 'page' : undefined"
      >Page {{ to }}
    </NuxtLink>
  </nav>
</template>
