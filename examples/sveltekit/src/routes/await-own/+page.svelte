<script lang="ts">
import { AwaitRegion, SkeletonText } from '@dotquilt/svelte';

// Promises the component makes itself, on the server too. Each of them fails.
const fail = (after: number) =>
  new Promise<string>((_, reject) =>
    setTimeout(reject, after, new Error(`Failed after ${after} ms`)),
  );
const notes = fail(20);
// Late enough to search again before it fails.
let search = $state(fail(3000));
</script>

<h1>Own promises</h1>
<AwaitRegion promise={notes} aria-label="Notes">
  {#snippet placeholder()}
    <SkeletonText lines={2} />
  {/snippet}
  {#snippet failed()}
    <p role="alert">We couldn't load these notes.</p>
  {/snippet}
</AwaitRegion>

<button
  type="button"
  onclick={() => (search = Promise.resolve('Two results'))}>Search again</button
>
<AwaitRegion promise={search} aria-label="Results">
  {#snippet placeholder()}
    <SkeletonText lines={1} />
  {/snippet}
  {#snippet children(text)}
    <p>{text}</p>
  {/snippet}
</AwaitRegion>
