# Dotquilt with Next.js

A small Next.js App Router project using `@dotquilt/react`:

- `app/page.tsx` is a Server Component. The client components it renders (`team-list.tsx`, `revenue-total.tsx`) render on the server too, so their placeholders are in the first HTML, before any JavaScript runs.
- Each client component loads its own data and passes `state` to its loader. The API routes in `app/api` wait 900 ms, so the placeholders show for a moment.
- `/revenue` is reached through a client-side `<Link>`: its chart loader starts fresh on a page Next swaps in without a document load.
- `/streaming` streams Server Components: `loading.tsx` and each `<Suspense>` show a Dotquilt placeholder until the server sends that part.

## Run it

To try it on its own, with the packages from npm:

```sh
npx giget@latest gh:b4rb13/dotquilt/examples/next dotquilt-next
cd dotquilt-next
npm install
npm run dev
```

To work on it with this repository's packages, from the repository root:

```sh
bun install
bun run build
bun run --cwd examples/next dev
```

Then open http://127.0.0.1:4360.

`tests/next` checks the same three things in a browser, plus the layout without JavaScript (`bun run test:e2e --project=next-chromium`, after `bun run build`). `/checks` holds the edge cases those tests drive; it isn't part of the example. The root `tsc` run skips this folder: `next build` type-checks it.
