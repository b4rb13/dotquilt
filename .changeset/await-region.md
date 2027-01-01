---
'dotquilt': patch
'@dotquilt/react': patch
'@dotquilt/vue': patch
'@dotquilt/svelte': patch
'@dotquilt/angular': patch
---

New in `@dotquilt/svelte`: `AwaitRegion`, a loading region for a promise, such as one a `load` function returns without awaiting it. It hands over to the answer, where an `{#await}` block swaps the placeholder out. A failure shows your message at once.

```svelte
<AwaitRegion promise={data.notes}>
  {#snippet placeholder()}<SkeletonText lines={2} />{/snippet}
  {#snippet children(notes)}<p>{notes}</p>{/snippet}
  {#snippet failed(error)}<p role="alert">Try again later.</p>{/snippet}
</AwaitRegion>
```
