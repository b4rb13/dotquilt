---
'dotquilt': patch
'@dotquilt/react': patch
'@dotquilt/vue': patch
'@dotquilt/svelte': patch
'@dotquilt/angular': patch
---

- Angular: data that arrives on the server, such as an `httpResource()`, is `ready` in the server HTML. The placeholder used to cover it there until JavaScript ran.
- Component tests in jsdom work with no setup. They used to stop at "ResizeObserver is not a constructor".
- A click on a Retry button no longer leaves a black focus ring round the finished chart. After the keyboard the ring still shows.
- ChartLoader's `target` finds where the plot ends under a line, so the dots no longer run on through the axis labels.
- An avatar's marks stay round while it hands over. They used to pull into a diamond.
- React: TypeScript accepts `fit` on SkeletonText.
- Text at the far end of a row, such as a time in a notification, takes shape where it stands. Its dots used to cross the whole card from the title.
- Under a line chart that hands over, the dots fill the whole area down to the axis. They used to run out where the line is high.
