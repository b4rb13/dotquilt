---
'@dotquilt/vue': minor
---

- Vue: `LoadingRegion`'s slots are typed, so `vue-tsc` and the editor catch a misspelt slot name such as `#placeholdr`. Before, it compiled and the region showed no placeholder.
