<script lang="ts">
import { LoadingRegion, SkeletonCircle, SkeletonText } from '@dotquilt/svelte';
import { onMount } from 'svelte';

interface Person {
  id: string;
  name: string;
  role: string;
}

/** One page of the list. Without people or an error it is still loading. */
interface Page {
  number: number;
  people?: Person[];
  more?: boolean;
  failed?: boolean;
}

async function fetchPage(number: number, signal: AbortSignal) {
  const response = await fetch(`/api/people?page=${number}`, { signal });
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return (await response.json()) as { people: Person[]; more: boolean };
}

let pages = $state<Page[]>([{ number: 1 }]);
let button = $state<HTMLButtonElement>();
const last = $derived(pages[pages.length - 1] as Page);
const loading = $derived(!last.people && !last.failed);
const count = $derived(
  pages.reduce((sum, page) => sum + (page.people?.length ?? 0), 0),
);
const request = new AbortController();

/** Loads a page in the last place: a new one, or the one that failed. */
function load(number: number) {
  const settle = (answer: Omit<Page, 'number'>) => {
    if (!request.signal.aborted) pages[number - 1] = { number, ...answer };
  };
  pages[number - 1] = { number };
  fetchPage(number, request.signal).then(settle, () =>
    settle({ failed: true }),
  );
}

function showMore() {
  if (last.failed) load(last.number);
  else if (last.more) load(last.number + 1);
}

// Loads the next page before the button is reached. Leave this out for a list
// that only grows when people ask.
$effect(() => {
  if (!last.more || !button) return;
  const near = new IntersectionObserver(
    ([entry]) => entry?.isIntersecting && showMore(),
    { rootMargin: '300px' },
  );
  near.observe(button);
  return () => near.disconnect();
});

onMount(() => {
  load(1);
  return () => request.abort();
});
</script>

<section>
  <p role="status">{count ? `${count} people` : ''}</p>
  <!-- A region for each page, so the rows above a new one never move. -->
  <div class="pages">
    {#each pages as page (page.number)}
      <LoadingRegion
        aria-label={`People, page ${page.number}`}
        state={page.people || page.failed ? 'ready' : 'pending'}
        timing={page.failed ? { duration: 0 } : undefined}
      >
        {#snippet placeholder()}
          <ul class="people">
            {#each [1, 2, 3, 4, 5] as row (row)}
              <li class="person">
                <SkeletonCircle style="width: 40px" />
                <SkeletonText lines={2} />
              </li>
            {/each}
          </ul>
        {/snippet}
        {#if page.failed}
          <p role="alert">We couldn’t load more people.</p>
        {:else}
          <ul class="people">
            {#each page.people ?? [] as person (person.id)}
              <li class="person">
                <span class="avatar" aria-hidden="true">{person.name[0]}</span>
                <p>{person.name}<br />{person.role}</p>
              </li>
            {/each}
          </ul>
        {/if}
      </LoadingRegion>
    {/each}
  </div>
  <!-- Always the same button, so it keeps the focus while a page loads. -->
  {#if loading || last.failed || last.more}
    <button
      bind:this={button}
      type="button"
      aria-disabled={loading}
      onclick={showMore}
    >
      {last.failed ? 'Try again' : 'Show more'}
    </button>
  {/if}
</section>
