---
'dotquilt': minor
'@dotquilt/react': minor
'@dotquilt/vue': minor
'@dotquilt/svelte': minor
'@dotquilt/angular': minor
---

- New on ChartLoader: `target`, a CSS selector for the line, bars or points a chart library draws, such as `.recharts-line-curve`. The loader measures them itself, so there is no function to write, no ref, and it works in plain HTML. A selector that finds nothing in a drawn chart says so in the console.
- `variant="bar"` and `variant="scatter"` now wait as bars and as points. Every variant used to show a line until you passed an animation.
- New on ChartLoader: `bars`, how many bars (or groups of points) the placeholder draws. Give it your chart's own number and each bar becomes one of the real ones, instead of ten regrouping into six.
- The drifting glow lights only the bars and points of those charts, and no longer the gaps between them.
