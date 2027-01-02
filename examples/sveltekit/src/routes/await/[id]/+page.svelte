<script lang="ts">
import { AwaitRegion, SkeletonText } from '@dotquilt/svelte';
import { invalidate, invalidateAll } from '$app/navigation';

let { data } = $props();

const answers = new Map<string, Promise<string>>();
function weather(city: string) {
  const known = answers.get(city);
  if (known) return known;
  const answer = new Promise<string>((resolve) =>
    setTimeout(resolve, 500, `${city}: clear skies all day.`),
  );
  answers.set(city, answer);
  return answer;
}
let city = $state('Oslo');
let shown = $state(false);
let keep = $state(false);
</script>

<h1>Report {data.id}</h1>
<!-- Safari paints a streamed page once it has some 200 characters. -->
<p>
  The notes below come from the server while you read this. The page is sent at
  once, and a slow query holds back only its own place. Until then, dots keep
  that place, and they take the shape of the words when those arrive.
</p>
<!-- Another report starts over. A newer copy of this one loads over it. -->
{#key data.id}
  <AwaitRegion promise={data.notes} keep aria-label="Notes">
    {#snippet placeholder()}
      <SkeletonText lines={2} />
    {/snippet}
    {#snippet children(notes)}
      {#each notes as note (note)}
        <p>{note}</p>
      {/each}
    {/snippet}
    {#snippet failed()}
      <p role="alert">
        We couldn't load this report.
        <button type="button" onclick={() => invalidate('report:notes')}>
          Try again
        </button>
      </p>
    {/snippet}
  </AwaitRegion>
{/key}
<button type="button" onclick={() => invalidateAll()}>Check for new</button>
<p>
  <a href="/await/1">First</a>
  <a href="/await/2">Second</a>
  <a href="/await/missing">Missing</a>
</p>

<label><input type="checkbox" bind:checked={shown} /> Weather</label>
<label><input type="checkbox" bind:checked={keep} /> Keep the old answer</label>
<button type="button" onclick={() => (city = city === 'Oslo' ? 'Lima' : 'Oslo')}
  >Another city</button
>
{#if shown}
  <AwaitRegion promise={weather(city)} {keep} aria-label="Weather">
    {#snippet placeholder()}
      <SkeletonText lines={1} />
    {/snippet}
    {#snippet children(text)}
      <p>{text}</p>
    {/snippet}
  </AwaitRegion>
{/if}
