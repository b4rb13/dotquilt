# UI SDK

**Status:** proposal for the owner (2026-12-11). Nothing is built until it is approved.

[UI SDK](https://ui-sdk.dev) is Vercel Labs' core of UI behaviours, in beta, and one of the bases shadcn projects can start from. Its agent bridge lets an AI agent read a page's components and act on them.

**The gap.** While a region loads, the bridge skips everything inside it, because the content is hidden. It doesn't say that anything is loading. An agent asked to press Export in a table that is still loading is told `No component "Export" on the page`, and has no reason to wait. UI SDK ships no loading primitive, and the skeleton in shadcn's UI SDK base is invisible to the bridge too.

**Recommendation: build it, but only as one shadcn block and one docs page.** No package, no change to `packages/`, and no new dependency for anyone who doesn't install the block. About a day, in one PR.

## What we'd ship

1. **A registry block, `loading-region`.** One 83-line file that people copy into their React project with `npx shadcn add https://dotquilt.dev/r/loading-region.json`. They own the source, so a UI SDK update can't break a Dotquilt release.
2. **A docs guide, `/docs/guides/ui-sdk/`.** What agents see, the block, and the same primitive as web components. It can also say that our five existing blocks work on shadcn's UI SDK base: all five install and type-check there unchanged.
3. **A test.** One page in `examples/dashboard`, with UI SDK pinned to an exact beta as that example's dependency only.

## API

```tsx
<LoadingRegion
  aria-label="Recent orders"
  state={orders.isPending ? 'pending' : orders.isFetching ? 'refreshing' : 'ready'}
  error={orders.error?.message}
  onReload={() => orders.refetch()}
  placeholder={<TableLoader />}
>
  <OrdersTable />
</LoadingRegion>
```

It takes every prop of Dotquilt's own `LoadingRegion`, plus `error` and `onReload`. The `aria-label` is the name agents use. While it loads, the agent reads:

```json
{ "component": "loading-region", "label": "Recent orders", "value": "pending", "pending": true, "actions": ["reload", "waitUntilReady"] }
```

and can wait for the data, then act, in one call:

```js
await agent.act({ steps: [
  { ref: 'Recent orders', action: 'waitUntilReady' },
  { ref: 'Export', action: 'press' },
] });
```

**Agents don't set the state.** It works, but `ready` too early shows empty content, and `pending` hides real content and then holds up the agent's own call for 15 seconds. `reload` asks the app to load again instead.

## What the prototype showed

Published `dotquilt` 0.3.0 with UI SDK 0.1.0-beta.25. A first version let agents set the state, to answer the questions below. The block itself then passed in Chromium, Firefox and WebKit.

| Question | Answer | Seen |
| --- | --- | --- |
| Can the primitive's state drive `dotquilt-region`? | Yes | In web components and React, including Strict Mode and server rendering. |
| Can an agent read and change it? | Yes | It read and set the state, reloaded, and waited for a load before pressing a button that had been hidden. A failed load reached it as the app's message, and the app could refuse a change. |
| Does the handoff still play and clean up? | Yes | It ended as `complete`; with reduced motion it swapped at once. Chromium's listener count was the same after 5 and 45 load cycles, and after 45 React mounts removed mid-handoff. |

Not tested: Vue, Svelte, Solid and Angular, a real AI model, and WebMCP.

## Cost

- **Dotquilt's packages:** 0 bytes.
- **An app already on UI SDK:** about 1.8 KB gzip in React, 1 KB as web components.
- **An app not on UI SDK:** not worth it. The agent bridge alone is about 25 KB gzip.

## Risks

- **The beta moves fast:** 21 releases in four weeks, and the `agent` key is marked experimental. The primitive ran unchanged on betas 10, 14, 17, 20 and 25, but the bridge around it changed.
- **Hidden content relies on the bridge.** On beta 10 an agent could press a button inside pending content. By beta 14 the bridge skipped it, because Dotquilt hides it with `visibility: hidden`. The bridge doesn't see our `inert`, which is inside the shadow root. Our test has to guard this.
- **It sees less than it seems to.** The bridge lists only UI SDK components, so plain HTML never appears, pending or not. It reports the region's state, not the dots.
- **Waiting stops after 15 seconds.** The bridge then says the action is still running and carries on to the next step.
- **Small audience.** It helps only apps that use UI SDK and give an agent its bridge. Tests don't need it: Playwright can already read the region's `presentation`.

If UI SDK ships its own loading primitive, we delete the block and keep the guide.

## For the owner

Approve the block, the guide and the test? If not, the fallback is the guide alone, with the file to copy from it.
