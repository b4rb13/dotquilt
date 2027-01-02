<script setup lang="ts">
import { ref } from 'vue';
import OrderDrawer, { type Order } from './OrderDrawer.vue';

defineProps<{ orders: Order[] }>();
const open = ref<Order>();
</script>

<template>
  <ul>
    <li v-for="order in orders" :key="order.id">
      <button type="button" @click="open = order">{{ order.customer }}</button>
    </li>
  </ul>
  <!-- The key gives every order a drawer, and a first load, of its own. -->
  <OrderDrawer
    v-if="open"
    :key="open.id"
    :order="open"
    @close="open = undefined"
  />
</template>
