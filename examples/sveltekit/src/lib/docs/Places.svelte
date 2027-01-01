<script lang="ts">
import { LoadingRegion, SkeletonText } from '@dotquilt/svelte';
import { onMount } from 'svelte';
import Photo from './Photo.svelte';

interface Place {
  id: string;
  name: string;
  photo: string;
}

let places = $state<(Place | undefined)[]>([undefined, undefined, undefined]);

onMount(() => {
  const request = new AbortController();
  fetch('/api/places', { signal: request.signal })
    .then((response) => response.json())
    .then(
      (answer) => {
        places = answer;
      },
      () => {},
    );
  return () => request.abort();
});
</script>

<div class="places">
  <!-- The name hands over with the data, each photo when it is there. Without
       a key, a placeholder turns into its place. -->
  {#each places as place}
    <div class="place">
      <Photo src={place?.photo} alt={place?.name} />
      <LoadingRegion
        aria-label={place?.name ?? 'Place'}
        state={place ? 'ready' : 'pending'}
      >
        {#snippet placeholder()}<SkeletonText lines={1} />{/snippet}
        <p>{place?.name}</p>
      </LoadingRegion>
    </div>
  {/each}
</div>
