<script lang="ts" generics="T">
import { LoadingRegion } from '@dotquilt/svelte';
import type { Snippet } from 'svelte';

/** A dashboard panel that loads, refreshes, comes back empty or fails. */
interface Props {
  label: string;
  /** The latest rows, once there are any. */
  data?: T[] | undefined;
  loading: boolean;
  failed?: boolean;
  empty: string;
  retry(): void;
  placeholder: Snippet;
  children: Snippet<[T[]]>;
}
let {
  label,
  data,
  loading,
  failed = false,
  empty,
  retry,
  placeholder,
  children,
}: Props = $props();

/** First load, a refresh over data already on screen, or settled. */
const phase = $derived(
  !loading ? 'ready' : data === undefined ? 'pending' : 'refreshing',
);

let heading: HTMLElement | undefined;
function tryAgain() {
  // The button is about to go: keep a keyboard user's place.
  heading?.focus();
  retry();
}
</script>

<section>
  <h2 bind:this={heading} tabindex="-1">{label}</h2>
  <!-- An error or an empty answer isn't a reveal: swap at once. -->
  <LoadingRegion
    aria-label={label}
    state={phase}
    delay={150}
    minDisplay={500}
    timing={failed || !data?.length ? { duration: 0 } : undefined}
    {placeholder}
  >
    {#if data?.length}
      {@render children(data)}
    {:else if data}
      <p>{empty}</p>
    {/if}
  </LoadingRegion>
  {#if failed}
    <p role="alert">
      Couldn’t load this.
      <button type="button" onclick={tryAgain}>Try again</button>
    </p>
  {/if}
</section>
