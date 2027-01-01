---
'dotquilt': patch
'@dotquilt/react': patch
'@dotquilt/vue': patch
'@dotquilt/svelte': patch
'@dotquilt/angular': patch
---

A region hides everything inside its hidden layer. Elements with `transition: all`, such as shadcn/ui's buttons and badges, no longer show for a moment after loading ends or starts again, and an element with its own `visibility: visible`, such as a chart's open tooltip, no longer shows through the placeholder.
