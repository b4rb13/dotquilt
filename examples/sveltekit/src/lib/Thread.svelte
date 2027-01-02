<script lang="ts">
import { LoadingRegion, SkeletonText } from '@dotquilt/svelte';

export interface Message {
  id: number;
  text: string;
}

// `messages` is a promise `load` returned without waiting for it.
let { id, messages }: { id: string; messages: Promise<Message[]> } = $props();

let answer = $state.raw<{ id: string; list: Message[] }>();
let waiting = $state(true);
let failed = $state(false);

// Another thread's messages don't count. A newer copy of these loads over them.
const list = $derived(answer?.id === id ? answer.list : undefined);

$effect(() => {
  const asked = id;
  // The answer for a thread the visitor has left is dropped.
  let current = true;
  waiting = true;
  failed = false;
  messages.then(
    (list) => {
      if (!current) return;
      answer = { id: asked, list };
      waiting = false;
    },
    () => {
      if (!current) return;
      failed = true;
      waiting = false;
    },
  );
  return () => {
    current = false;
  };
});
</script>

<LoadingRegion
  aria-label="Thread"
  state={!waiting ? 'ready' : list ? 'refreshing' : 'pending'}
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
