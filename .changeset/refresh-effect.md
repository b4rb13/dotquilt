---
'dotquilt': minor
'@dotquilt/react': minor
'@dotquilt/vue': minor
'@dotquilt/svelte': minor
'@dotquilt/angular': minor
---

- New on LoadingRegion and TextLoader: `refresh-effect="changes"` (`refreshEffect`) shows which values changed when a refresh lands. Each one shows as a short run of marks, and the new value comes in as they leave; everything else, down to a figure's first digits, stays still. It is off by default and loads only when an element asks for it.
- The row of marks above a refreshing region fades out when the refresh lands instead of vanishing.
