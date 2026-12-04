<script lang="ts">
import { defineMark } from 'dotquilt/marks';

// A mark of the app's own, defined as this module loads: on the server for
// the first HTML, and in the browser for the loaders that take it over.
const ring = defineMark('ring', {
  path: 'M12 1a11 11 0 1 1 0 22a11 11 0 1 1 0-22ZM12 5a7 7 0 1 0 0 14a7 7 0 1 0 0-14Z',
  viewBox: '0 0 24 24',
  fillRule: 'evenodd',
});
</script>

<script setup lang="ts">
// A custom mark in each placeholder tests/nuxt drives; not part of the example.
import {
  SkeletonBlock,
  SkeletonCircle,
  SkeletonLine,
  SkeletonText,
  TypingDots,
} from '@dotquilt/vue';
</script>

<template>
  <h1>Marks</h1>
  <SkeletonBlock data-check="block" :mark="ring" style="height: 36px" />
  <SkeletonBlock data-check="block-2" :mark="ring" style="height: 36px" />
  <SkeletonLine data-check="line" :mark="ring" />
  <SkeletonCircle data-check="circle" :mark="ring" />
  <SkeletonText data-check="text" :mark="ring" :lines="2" />
  <TypingDots data-check="dots" :mark="ring" />
</template>
