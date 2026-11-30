# Dotquilt dashboard

A shadcn/ui dashboard built from Dotquilt's [shadcn registry](https://dotquilt.dev/docs/guides/react/#shadcnui): stat cards, a chart, team cards, an invoice table and an assistant reply, each holding its shape in marks while its data loads, then handing over to it.

The blocks in `registry/dotquilt/` are the registry's sources: `dotquilt.dev/r/<name>.json` serves them, and this app is where they are built and tested (`tests/dashboard`). In your own app, add them with the shadcn CLI:

```sh
npx shadcn@latest add https://dotquilt.dev/r/stat-card.json
```

The data in `lib/data.ts` arrives after a delay, as if from an API. **Reload** loads it again; the theme button switches shadcn's light and dark themes.

```sh
bun install
bun run --cwd examples/dashboard dev   # http://localhost:4364
```
