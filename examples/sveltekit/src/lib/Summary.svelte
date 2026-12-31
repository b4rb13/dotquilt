<script lang="ts">
import { LoadingRegion, SkeletonText } from '@dotquilt/svelte';
import { onMount } from 'svelte';

let text = $state<string>();

onMount(() => {
  fetch('/api/summary')
    .then((response) => (response.ok ? response.json() : Promise.reject()))
    .then((summary) => (text = summary.text))
    .catch(() => (text = 'The summary couldn’t be loaded.'));
});
</script>

<LoadingRegion state={text ? 'ready' : 'pending'} aria-label="Quarterly summary">
  {#snippet placeholder()}
    <SkeletonText lines={3} />
  {/snippet}
  <p>{text}</p>
</LoadingRegion>
