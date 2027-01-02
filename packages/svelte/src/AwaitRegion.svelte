<script lang="ts" generics="T">
import { type Snippet, untrack } from 'svelte';
import LoadingRegion, { type LoadingRegionProps } from './LoadingRegion.svelte';

interface Props
  extends Omit<LoadingRegionProps, 'children' | 'state' | 'cycle'> {
  /** What to wait for. A value that is already there shows at once. */
  promise: T | PromiseLike<T>;
  /** Your content, with the answer. */
  children?: Snippet<[T]> | undefined;
  /** Shown instead, at once, when the promise fails, with the error. */
  failed?: Snippet<[unknown]> | undefined;
  /** Keep the old answer on screen, as a refresh, while a new promise waits. */
  keep?: boolean | undefined;
}
let {
  promise,
  children,
  failed,
  keep = false,
  timing,
  element = $bindable(),
  ...region
}: Props = $props();

type Answer = { value: T } | { error: unknown };
const isPromise = (value: unknown): value is PromiseLike<T> =>
  typeof (value as PromiseLike<T> | undefined)?.then === 'function';

// In the browser a region becomes pending only once it knows that the answer
// isn't there yet. The server's HTML already shows the placeholder, and
// hydration has to match it. Ids made in the browser are "c1", "c2", ….
const uid = $props.id();
const given = untrack(() => promise);
let answer = $state.raw<Answer | undefined>(
  isPromise(given) ? undefined : { value: given },
);
let waiting = $state(isPromise(given) && !/^c\d+$/.test(uid));
let cycle = $state(0);

// Effects don't run on the server, where a failure nobody listens for stops the
// process. The browser makes or receives the promise again, and shows it.
if (typeof document === 'undefined' && isPromise(given))
  given.then(undefined, () => {});

$effect.pre(() => {
  const next = promise;
  if (!isPromise(next)) {
    answer = { value: next };
    waiting = false;
    return;
  }
  // An answer to a promise that has been replaced is dropped.
  let current = true;
  let settled = false;
  const settle = (result: Answer) => {
    if (!current) return;
    settled = true;
    answer = result;
    waiting = false;
  };
  next.then(
    (value) => settle({ value }),
    (error: unknown) => {
      settle({ error });
      // Nobody shows it, so it stays an unhandled rejection, as in {#await}.
      if (current && !failed) throw error;
    },
  );
  // A promise that has resolved answers within this task, before the page is
  // painted again: then there is nothing to wait for.
  void (async () => {
    for (let i = 0; i < 5; i++) await undefined;
    if (!current || settled) return;
    if (!keep || !answer || 'error' in answer) {
      if (answer) cycle += 1;
      answer = undefined;
    }
    waiting = true;
  })();
  return () => {
    current = false;
  };
});
</script>

<LoadingRegion
  {...region}
  bind:element
  {cycle}
  timing={answer && 'error' in answer ? { ...timing, duration: 0 } : timing}
  state={waiting ? (answer ? 'refreshing' : 'pending') : 'ready'}
>
  {#if answer && 'error' in answer}{@render failed?.(
      answer.error,
    )}{:else if answer}{@render children?.(answer.value)}{/if}
</LoadingRegion>
