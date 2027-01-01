# Dotquilt dashboard

Live at **https://demo.dotquilt.dev** (and the assistant at [/chat](https://demo.dotquilt.dev/chat)), deployed from `main` as the Vercel project `dotquilt-demo`.

A shadcn/ui dashboard built from Dotquilt's [shadcn registry](https://dotquilt.dev/docs/guides/react/#shadcnui): stat cards, a chart, team cards, an invoice table and an assistant reply, each holding its shape in marks while its data loads, then handing over to it.

The blocks in `registry/dotquilt/` are the registry's sources: `dotquilt.dev/r/<name>.json` serves them, and this app is where they are built and tested (`tests/dashboard`). In your own app, add them with the shadcn CLI:

```sh
npx shadcn@latest add @dotquilt/stat-card
```

The data in `lib/data.ts` arrives after a delay, as if from an API. **Reload** loads it again; the theme button switches shadcn's light and dark themes.

`/chat` is an assistant whose replies come from a script (`lib/chat.ts`), so it needs no model or API key: typing dots unroll into a reply that streams in word by word, and the chart and table a "tool" returns hold their shape in marks until they arrive.

`/lab` shows every case the loaders have to handle, with controls: more, fewer or no real items than placeholders, slow data, a slow-motion handover, marks, a phone's width and right-to-left text.

`/skeletons` shows shadcn/ui's own skeleton layouts with the `skeleton` block in place of the grey boxes.

`/agent` shows what an AI agent reads through [UI SDK](https://ui-sdk.dev)'s agent bridge while a loading region loads ([guide](https://dotquilt.dev/docs/guides/ui-sdk/)). UI SDK is in beta, so this app pins an exact version. `tests/dashboard/agent.spec.ts` checks that an agent can't act on content that is still loading: run it before moving to another version.

```sh
bun install
bun run --cwd examples/dashboard dev   # http://localhost:4364
```
