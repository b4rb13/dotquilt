---
'@dotquilt/react': patch
'@dotquilt/vue': patch
'@dotquilt/svelte': patch
'@dotquilt/angular': patch
---

`delay` works for the first `LoadingRegion` a page adds in the browser. That region used to show its placeholder at once, so a fast first answer still played the whole handoff. Placeholders in the server's HTML still show at once.
