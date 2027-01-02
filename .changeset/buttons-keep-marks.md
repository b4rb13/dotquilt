---
'dotquilt': patch
'@dotquilt/react': patch
'@dotquilt/vue': patch
'@dotquilt/svelte': patch
'@dotquilt/angular': patch
---

Buttons, small tags and progress bars keep their own marks when loading ends. Buttons with `transition: all`, as in shadcn/ui, got no marks; a tag about 20 px high took a button's, and a progress bar's filled part took those of the words below it.
