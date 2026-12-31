<script setup lang="ts">
import { SkeletonText } from '@dotquilt/vue';
import { look } from './look';

// Vue passes every other prop and listener on to the loader by itself.
</script>

<template>
  <SkeletonText v-bind="look" />
</template>
