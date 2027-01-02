---
'dotquilt': patch
'@dotquilt/react': patch
'@dotquilt/vue': patch
'@dotquilt/svelte': patch
'@dotquilt/angular': patch
---

New in `@dotquilt/react`: `SuspenseRegion`, a loading region for content that suspends, such as `use()`, a router's `<Await>` or a streamed Server Component. Before, a placeholder in `<Suspense fallback>` was swapped out without a handoff.

```tsx
<SuspenseRegion placeholder={<SkeletonText lines={3} />}>
  <RevenueSummary />
</SuspenseRegion>
```

Streamed content that arrives before your scripts shows at once, and content that is already there shows without a placeholder. Pass `refreshing` during a transition to keep the old content on screen.
