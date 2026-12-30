---
'dotquilt': minor
'@dotquilt/react': minor
'@dotquilt/vue': minor
'@dotquilt/svelte': minor
'@dotquilt/angular': minor
---

Five new hover effects. While a placeholder waits, its marks can answer the mouse with `pointer-response` (`pointerResponse` in React, Svelte and Angular):

- `grow` swells the marks under the pointer.
- `part` moves marks out of its way, and `gather` draws them in.
- `ripple` sends rings out from where it moves.
- `trail` keeps its path lit for a moment.

`lift` stays as it was. Every effect works on skeletons, ChartLoader, TableLoader and TextLoader with any mark, and stays still for touch, reduced motion, pause and forced colours. The code loads only when a loader asks for an effect.
