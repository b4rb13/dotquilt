# Dotquilt with chart and table libraries

A small Vite and React app that puts `@dotquilt/react` in front of the libraries people already use:

- `src/recharts-line.tsx` and `src/recharts-bars.tsx`: Recharts. `src/svg-target.ts` reads the line or the bars it drew, so the marks land on them.
- `src/chartjs-line.tsx`, `src/chartjs-bars.tsx` and `src/echarts-bars.tsx`: charts on a canvas. Chart.js and ECharts say where they drew each value.
- `src/tanstack-table.tsx`: TanStack Table.
- `src/dashboard.tsx` and `src/panel.tsx`: a KPI, a chart and a table that load, refresh, come back empty and fail on their own (`/dashboard.html`).
- `src/query-result.ts`: TanStack Query and SWR results for those panels (`/queries.html`).
- `src/virtual-list.tsx` and `src/infinite-list.tsx`: 10,000 rows with TanStack Virtual, and a list that loads its next page at its end (`/lists.html`).

The Recharts, TanStack Table, dashboard and query files are the code shown in the guides on dotquilt.dev.

## Run it

To try it on its own, with the packages from npm:

```sh
npx giget@latest gh:b4rb13/dotquilt/examples/libraries dotquilt-libraries
cd dotquilt-libraries
npm install
npm run dev
```

To work on it with this repository's packages, from the repository root:

```sh
bun install
bun run build
bun run --cwd examples/libraries dev
```

Then open http://127.0.0.1:4365. `tests/libraries` checks it in a browser (`bun run test:e2e --project=libraries-chromium`, after `bun run build`).
