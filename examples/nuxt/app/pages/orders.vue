<script setup lang="ts">
// The drawer guide's Vue example; tests/nuxt answers its requests.
import Orders from '~/docs/Orders.vue';
import '../../../site/drawer.css';

const orders = [
  { id: '1042', customer: 'Nordwind', total: '$1,280.00' },
  { id: '1043', customer: 'Globex', total: '$640.00' },
];
</script>

<template>
  <div><Orders :orders="orders" /></div>
</template>
