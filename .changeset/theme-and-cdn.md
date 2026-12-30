---
'dotquilt': minor
---

- ChartLoader and TableLoader follow a theme that switches with `data-theme`, or with any other attribute of `<html>`. They kept the old colours until `refreshStyles` was called.
- Tables and charts hand over their marks when each entry comes from a CDN as a file of its own, such as `esm.sh/dotquilt/table`. The marks used to vanish there.
- The row of marks above a refreshing region sits 3 px above it instead of 6, so it no longer crosses a heading or button at an ordinary distance. Set `--dotquilt-refresh-gap: 6px` for the old place.
