<script lang="ts">
// A page whose first loaders arrive on a click. `?served` puts them in the
// server's HTML; tests/sveltekit.
import { LoadingRegion, SkeletonText, TextLoader } from '@dotquilt/svelte';
import { page } from '$app/state';

let open = $state(page.url.searchParams.has('served'));
</script>

<h1>Late</h1>
<button type="button" onclick={() => (open = true)}>Open</button>
{#if open}
  <TextLoader state="pending" delay={60_000} aria-label="Total" mask="$00,000" />
  <LoadingRegion state="pending" delay={60_000} aria-label="Details">
    {#snippet placeholder()}<SkeletonText lines={2} />{/snippet}
  </LoadingRegion>
{/if}
