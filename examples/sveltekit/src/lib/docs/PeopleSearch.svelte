<script lang="ts">
import { LoadingRegion, SkeletonCircle, SkeletonText } from '@dotquilt/svelte';
import { onMount } from 'svelte';

interface Person {
  id: string;
  name: string;
  role: string;
}

async function fetchPeople(text: string, signal: AbortSignal) {
  const response = await fetch(`/api/people?q=${encodeURIComponent(text)}`, {
    signal,
  });
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return (await response.json()) as Person[];
}

let text = $state('');
let answer = $state<{ text: string; people: Person[] }>();
let status = $state<'loading' | 'done' | 'failed'>('loading');
let latest: AbortController | undefined;

function search() {
  // Only the latest search may update the list.
  latest?.abort();
  const request = new AbortController();
  latest = request;
  const searched = text;
  status = 'loading';
  fetchPeople(searched, request.signal).then(
    (people) => {
      if (request.signal.aborted) return;
      answer = { text: searched, people };
      status = 'done';
    },
    () => {
      if (request.signal.aborted) return;
      // The last results don't answer this search.
      answer = undefined;
      status = 'failed';
    },
  );
}

onMount(() => {
  search();
  return () => latest?.abort();
});
</script>

<section>
  <label>
    Search people
    <input type="search" bind:value={text} oninput={search} />
  </label>
  <p class="found" role="status">{answer ? `${answer.people.length} found` : ''}</p>
  <!-- With results on screen a new search keeps them there. -->
  <LoadingRegion
    aria-label="People"
    state={status !== 'loading' ? 'ready' : answer ? 'refreshing' : 'pending'}
    timing={status === 'failed' ? { duration: 0 } : undefined}
  >
    {#snippet placeholder()}
      <ul class="people">
        {#each [1, 2, 3, 4] as row (row)}
          <li class="person">
            <SkeletonCircle style="width: 40px" />
            <SkeletonText lines={2} />
          </li>
        {/each}
      </ul>
    {/snippet}
    {#if status === 'failed'}
      <p role="alert">
        We couldn’t search right now.
        <button type="button" onclick={search}>Try again</button>
      </p>
    {:else if answer?.people.length === 0}
      <p>No one matches “{answer.text}”.</p>
    {:else}
      <ul class="people">
        {#each answer?.people ?? [] as person (person.id)}
          <li class="person">
            <span class="avatar" aria-hidden="true">{person.name[0]}</span>
            <p>{person.name}<br />{person.role}</p>
          </li>
        {/each}
      </ul>
    {/if}
  </LoadingRegion>
</section>
