<!-- The page's first loader appears on a click, long after the page loaded. -->
<script lang="ts">
import { LoadingRegion, SkeletonText } from '@dotquilt/svelte';

let open = $state(false);
let note = $state<string>();
</script>

<button type="button" onclick={() => (open = true)}>Open</button>
<button type="button" onclick={() => (note = 'The note is here.')}>
  Answer
</button>
{#if open}
  <LoadingRegion aria-label="Note" state={note ? 'ready' : 'pending'}>
    {#snippet placeholder()}<SkeletonText lines={1} />{/snippet}
    <p>{note}</p>
  </LoadingRegion>
{/if}
