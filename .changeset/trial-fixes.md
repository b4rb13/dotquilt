---
'dotquilt': patch
'@dotquilt/react': patch
'@dotquilt/vue': patch
'@dotquilt/svelte': patch
'@dotquilt/angular': patch
---

- Focus stays with the region when a Retry button in it disappears as the load begins. It used to fall back to the page.
- When a list with avatars or images gives way to a message, such as "No one here yet", its rows fade in place. Their marks used to cross each other and spill onto what follows. Rows that a closing list would cut now fade before its edge reaches them.
- `cycle` also takes a number, such as a page or a counter.
- ChartLoader's `target` also says when it finds nothing if the `<svg>` is the region's own child, and the warning for an empty `placeholder` says what is missing.
