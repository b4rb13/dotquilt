<script lang="ts">
import { LoadingRegion, SkeletonBlock } from '@dotquilt/svelte';
import type { Snippet } from 'svelte';

interface CalendarEvent {
  day: number;
  title: string;
}

/** Without `events`, the month waits for them. */
const { events }: { events?: CalendarEvent[] } = $props();

// The days that wait. An event on another day simply appears there.
const guess = [3, 9, 12, 18, 24];
// June 2027: 30 days, and the first is a Tuesday.
const days = Array.from({ length: 30 }, (_, index) => index + 1);
const date = (day: number) => `2027-06-${String(day).padStart(2, '0')}`;
</script>

{#snippet month(content: Snippet<[number]>)}
  <ol class="month" style="--first: 2">
    {#each days as day (day)}
      <li class="day">
        <time datetime={date(day)}>{day}</time>
        {@render content(day)}
      </li>
    {/each}
  </ol>
{/snippet}

{#snippet waiting(day: number)}
  {#if guess.includes(day)}<SkeletonBlock class="event" />{/if}
{/snippet}

{#snippet loaded(day: number)}
  {#each events?.filter((event) => event.day === day) ?? [] as { title } (title)}
    <p class="event">{title}</p>
  {/each}
{/snippet}

<LoadingRegion aria-label="June 2027" state={events ? 'ready' : 'pending'}>
  {#snippet placeholder()}{@render month(waiting)}{/snippet}
  {@render month(loaded)}
</LoadingRegion>
