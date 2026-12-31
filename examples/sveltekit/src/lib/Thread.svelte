<script lang="ts">
import { LoadingRegion, SkeletonText } from '@dotquilt/svelte';

export interface Message {
  id: number;
  text: string;
}

// `messages` is a promise `load` returned without waiting for it.
let { id, messages }: { id: string; messages: Promise<Message[]> } = $props();

let list = $state.raw<Message[]>();
let failed = $state(false);

$effect(() => {
  // The answer for a thread the visitor has left is dropped.
  let current = true;
  list = undefined;
  failed = false;
  messages.then(
    (answer) => {
      if (current) list = answer;
    },
    () => {
      if (current) failed = true;
    },
  );
  return () => {
    current = false;
  };
});
</script>

<LoadingRegion
  aria-label="Thread"
  state={list || failed ? 'ready' : 'pending'}
  cycle={id}
  timing={failed ? { duration: 0 } : undefined}
>
  {#snippet placeholder()}
    <SkeletonText lines={3} />
  {/snippet}
  {#if failed}
    <p role="alert">We couldn't load this thread. Try again later.</p>
  {:else if list}
    {#each list as message (message.id)}
      <p>{message.text}</p>
    {/each}
  {/if}
</LoadingRegion>
