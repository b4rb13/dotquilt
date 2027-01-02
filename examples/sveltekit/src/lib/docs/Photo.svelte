<script lang="ts">
import { LoadingRegion, SkeletonBlock } from '@dotquilt/svelte';
import { onMount } from 'svelte';

/** A photo that keeps its placeholder until the file is there. */
let { src, alt }: { src?: string; alt?: string } = $props();

// The address goes with the answer, so a new photo starts over.
let answer = $state<{ src?: string; failed: boolean }>();
let image = $state<HTMLImageElement>();
const settled = $derived(!!src && answer?.src === src);
const failed = $derived(settled && !!answer?.failed);

function settle(failed: boolean) {
  answer = { src, failed };
}

// In HTML from a server it can finish before Svelte listens.
onMount(() => {
  if (image?.complete) settle(!image.naturalWidth);
});
</script>

<!-- With a delay, a photo the browser already has shows no placeholder. -->
<LoadingRegion
  aria-label={alt ?? 'Photo'}
  state={settled ? 'ready' : 'pending'}
  timing={failed ? { duration: 0 } : undefined}
  delay={150}
>
  {#snippet placeholder()}
    <SkeletonBlock class="photo" />
  {/snippet}
  {#if failed}
    <p class="photo missing">No photo</p>
  {:else if src}
    <img
      bind:this={image}
      class="photo"
      {src}
      alt={alt ?? ''}
      width="600"
      height="400"
      loading="lazy"
      onload={() => settle(false)}
      onerror={() => settle(true)}
    />
  {/if}
</LoadingRegion>
