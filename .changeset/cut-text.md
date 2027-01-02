---
'dotquilt': minor
'@dotquilt/react': minor
'@dotquilt/vue': minor
'@dotquilt/svelte': minor
'@dotquilt/angular': minor
---

A TextLoader can cut its own text, with classes such as Tailwind's `truncate` and `line-clamp-2`. It waits on as many lines as it will take, and ends in "…" once it has loaded. A letter that doesn't fit is left out, so no marks are cut at the edge. The ellipsis used to be missing, the clamp was ignored, and in Safari it left only the first line. Taking the class away, as a "Read more" button does, shows all of the text.
