---
'dotquilt': patch
'@dotquilt/react': patch
'@dotquilt/vue': patch
'@dotquilt/svelte': patch
'@dotquilt/angular': patch
---

Loaders with margins, or with `left` and `right` insets, stay inside their container. They were as wide as the container itself and went past its edge by the size of the margin.
