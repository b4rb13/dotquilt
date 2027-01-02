<script setup lang="ts">
// The dashboard guide's panel, with each answer on a button; tests/nuxt.
import { TableLoader } from '@dotquilt/vue';
import { reactive } from 'vue';
import Panel from '~/docs/Panel.vue';

const result = reactive<{ data?: string[]; loading: boolean; failed: boolean }>(
  {
    loading: true,
    failed: false,
  },
);
const load = () => Object.assign(result, { loading: true, failed: false });
</script>

<template>
  <h1>Panel</h1>
  <button @click="load">Load</button>
  <button @click="Object.assign(result, { loading: false, data: ['Globex'] })">Answer</button>
  <button @click="Object.assign(result, { loading: false, data: [] })">Nothing</button>
  <button @click="Object.assign(result, { loading: false, failed: true })">Fail</button>
  <Panel v-bind="result" label="Invoices" empty="No invoices yet." @retry="load">
    <template #placeholder><TableLoader :rows="2" :row-height="40" /></template>
    <template #default="{ data }">
      <table><tbody><tr v-for="name in data" :key="name"><td>{{ name }}</td></tr></tbody></table>
    </template>
  </Panel>
</template>
