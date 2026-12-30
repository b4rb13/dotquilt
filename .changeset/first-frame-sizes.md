---
'dotquilt': patch
'@dotquilt/react': patch
'@dotquilt/vue': patch
'@dotquilt/svelte': patch
'@dotquilt/angular': patch
---

- Sizes set with Tailwind 4 classes (`w-3/5`, `size-12`) hold from the server's first frame. They used to apply only once the loader's code had loaded, so placeholders changed size on the way. If you allow Dotquilt's styles by CSP hash, compute the hashes again.
- When content is shorter than its placeholder, such as an error message, the marks without a place fade before the edge of the card reaches them.
