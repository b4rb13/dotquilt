<script lang="ts">
import { AwaitRegion, SkeletonCircle, SkeletonText } from '@dotquilt/svelte';

interface Person {
  id: string;
  name: string;
  role: string;
}

let text = $state('');
let found = $state<number>();
let latest: AbortController | undefined;

async function find(text: string) {
  // Only the latest search may answer.
  latest?.abort();
  const request = new AbortController();
  latest = request;
  try {
    const response = await fetch(`/api/people?q=${encodeURIComponent(text)}`, {
      signal: request.signal,
    });
    if (!response.ok) throw new Error(`Request failed: ${response.status}`);
    const people = (await response.json()) as Person[];
    if (latest === request) found = people.length;
    return { text, people };
  } catch (error) {
    if (latest === request) found = undefined;
    throw error;
  }
}

// The server only sends the placeholder: the browser asks for the people.
let answer = $state.raw(
  typeof window === 'undefined'
    ? new Promise<Awaited<ReturnType<typeof find>>>(() => {})
    : find(''),
);
const search = () => {
  answer = find(text);
};
$effect(() => () => latest?.abort());
</script>

<section>
  <label>
    Search people
    <input type="search" bind:value={text} oninput={search} />
  </label>
  <p class="found" role="status">{found === undefined ? '' : `${found} found`}</p>
  <!-- With results on screen a new search keeps them there. -->
  <AwaitRegion promise={answer} keep aria-label="People">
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
    {#snippet children({ text, people })}
      {#if people.length}
        <ul class="people">
          {#each people as person (person.id)}
            <li class="person">
              <span class="avatar" aria-hidden="true">{person.name[0]}</span>
              <p>{person.name}<br />{person.role}</p>
            </li>
          {/each}
        </ul>
      {:else}
        <p>No one matches “{text}”.</p>
      {/if}
    {/snippet}
    {#snippet failed()}
      <p role="alert">
        We couldn’t search right now.
        <button type="button" onclick={search}>Try again</button>
      </p>
    {/snippet}
  </AwaitRegion>
</section>
