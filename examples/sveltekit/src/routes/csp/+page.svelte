<script lang="ts">
// Dotquilt under a policy that allows stylesheets from this site only, as the
// Content Security Policy guide shows; tests/sveltekit.
import { LoadingRegion, SkeletonText } from '@dotquilt/svelte';
import { styles } from '#lib/docs/style-policies.ts';

let ready = $state(false);
</script>

<h1>Policy</h1>
<button type="button" onclick={() => (ready = true)}>Load</button>
<LoadingRegion
  aria-label="Note"
  state={ready ? 'ready' : 'pending'}
  stylePolicy={styles.region}
>
  {#snippet placeholder()}
    <SkeletonText lines={2} stylePolicy={styles.skeletonText} />
  {/snippet}
  {#if ready}<p>The invoice was paid.</p>{/if}
</LoadingRegion>
