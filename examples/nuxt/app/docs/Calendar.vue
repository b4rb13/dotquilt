<script setup lang="ts">
import { LoadingRegion, SkeletonBlock } from '@dotquilt/vue';

interface CalendarEvent {
  day: number;
  title: string;
}

/** Without `events`, the month waits for them. */
const props = defineProps<{ events?: CalendarEvent[] }>();

// The days that wait. An event on another day simply appears there.
const guess = [3, 9, 12, 18, 24];
const on = (day: number) => props.events?.filter((event) => event.day === day);
const date = (day: number) => `2027-06-${String(day).padStart(2, '0')}`;
</script>

<template>
  <LoadingRegion aria-label="June 2027" :state="events ? 'ready' : 'pending'">
    <template #placeholder>
      <!-- June 2027: 30 days, and the first is a Tuesday. -->
      <ol class="month" style="--first: 2">
        <li v-for="day in 30" :key="day" class="day">
          <time :datetime="date(day)">{{ day }}</time>
          <SkeletonBlock v-if="guess.includes(day)" class="event" />
        </li>
      </ol>
    </template>
    <ol class="month" style="--first: 2">
      <li v-for="day in 30" :key="day" class="day">
        <time :datetime="date(day)">{{ day }}</time>
        <p v-for="event in on(day)" :key="event.title" class="event">
          {{ event.title }}
        </p>
      </li>
    </ol>
  </LoadingRegion>
</template>
