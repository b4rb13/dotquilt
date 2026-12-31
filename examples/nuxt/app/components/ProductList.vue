<script setup lang="ts">
import { LoadingRegion, SkeletonText } from '@dotquilt/vue';

interface Product {
  id: number;
  name: string;
}

const kind = ref('bowls');
const { data, status } = useFetch('/api/products', {
  query: { kind },
  lazy: true,
  // Nuxt keeps the old answer while a new one loads: note what it is for.
  transform: (products: Product[]) => ({ kind: kind.value, products }),
});
const products = computed(() =>
  data.value?.kind === kind.value ? data.value.products : undefined,
);
const state = computed(() => {
  if (products.value)
    return status.value === 'pending' ? 'refreshing' : 'ready';
  return status.value === 'error' ? 'ready' : 'pending';
});
</script>

<template>
  <label>
    Show
    <select v-model="kind">
      <option>bowls</option>
      <option>lamps</option>
      <option>vases</option>
    </select>
  </label>
  <LoadingRegion aria-label="Products" :state="state" :cycle="kind">
    <template #placeholder><SkeletonText :lines="2" /></template>
    <ul v-if="products?.length">
      <li v-for="product in products" :key="product.id">{{ product.name }}</li>
    </ul>
    <p v-else-if="products">Nothing here yet.</p>
    <p v-else-if="status === 'error'" role="alert">
      We couldn't load the products. Try again later.
    </p>
  </LoadingRegion>
</template>
