<script lang="ts">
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

<script setup lang="ts">
import { LoadingRegion, SkeletonText } from '@dotquilt/vue';
import { onMounted, onUnmounted, ref } from 'vue';

const { order } = defineProps<{ order: Order }>();
const emit = defineEmits<{ close: [] }>();

const dialog = ref<HTMLDialogElement>();
const details = ref(loaded.get(order.id));
const failed = ref(false);
const request = new AbortController();

async function load() {
  failed.value = false;
  try {
    const response = await fetch(`/api/orders/${order.id}`, {
      signal: request.signal,
    });
    if (!response.ok) throw new Error(`Request failed: ${response.status}`);
    const answer: Details = await response.json();
    loaded.set(order.id, answer);
    details.value = answer;
  } catch {
    if (!request.signal.aborted) failed.value = true;
  }
}

onMounted(() => {
  dialog.value?.showModal();
  if (!details.value) load();
});
// Closing the drawer cancels its request.
onUnmounted(() => request.abort());
</script>

<template>
  <dialog
    ref="dialog"
    class="drawer"
    aria-labelledby="order-title"
    @close="emit('close')"
  >
    <form method="dialog"><button type="submit">Close</button></form>
    <!-- The list already knows these, so they don't wait. -->
    <h1 id="order-title">{{ order.customer }}</h1>
    <p>{{ order.total }}</p>
    <!-- An error is there at once, without the handoff. -->
    <LoadingRegion
      aria-label="Order details"
      :state="details || failed ? 'ready' : 'pending'"
      :delay="150"
      :timing="{ duration: failed ? 0 : 500 }"
    >
      <template #placeholder><SkeletonText :lines="4" /></template>
      <p v-if="failed" role="alert">
        We couldn’t load this order.
        <button type="button" @click="load">Try again</button>
      </p>
      <template v-if="details">
        <p>{{ details.address }}</p>
        <ul>
          <li v-for="item in details.items" :key="item">{{ item }}</li>
        </ul>
      </template>
    </LoadingRegion>
  </dialog>
</template>
