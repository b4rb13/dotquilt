---
'dotquilt': patch
'@dotquilt/react': patch
'@dotquilt/vue': patch
'@dotquilt/svelte': patch
'@dotquilt/angular': patch
---

Skeletons end on whole dots in Safari with any `--dotquilt-dot-size` and `--dotquilt-dot-gap`. When the two didn't add up to whole pixels, the grid drifted and the last dots were cut. Lines now round that sum to a whole pixel in every browser, and blocks do in Safari.
