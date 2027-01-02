# Dotquilt with Astro

A small Astro project using the native elements from `dotquilt`:

- `Skeleton.astro` renders a skeleton on the server with `renderStatic`, so it is in the first HTML and shows without JavaScript.
- `IslandRegion.astro` puts a loading region around a server island (`server:defer`) and hands over when the island's HTML arrives, also after a client-side navigation with `<ClientRouter />`.
- `Orders.astro` waits 900 ms, so the placeholder shows for a moment, and renders its own message when loading fails.

## Run it

To try it on its own, with the packages from npm:

```sh
npx giget@latest gh:b4rb13/dotquilt/examples/astro dotquilt-astro
cd dotquilt-astro
npm install
npm run dev
```

To work on it with this repository's packages, from the repository root:

```sh
bun install
bun run build
bun run --cwd examples/astro dev
```

Then open http://127.0.0.1:4366.

`tests/astro` checks it (`bun run test:e2e --project=astro-chromium`, after `bun run build`). The docs site's Astro guide shows these files.
