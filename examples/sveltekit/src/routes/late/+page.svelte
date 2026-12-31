<script lang="ts">
// A page whose first loader arrives on a click. `?served` puts it in the
// server's HTML; tests/sveltekit.
import { LoadingRegion, SkeletonText } from '@dotquilt/svelte';
import { page } from '$app/state';

let open = $state(page.url.searchParams.has('served'));
</script>

<h1>Late</h1>
<button type="button" onclick={() => (open = true)}>Open</button>
{#if open}
  <LoadingRegion state="pending" delay={60_000} aria-label="Details">
    {#snippet placeholder()}<SkeletonText lines={2} />{/snippet}
  </LoadingRegion>
{/if}
