---
'dotquilt': patch
'@dotquilt/react': patch
'@dotquilt/vue': patch
'@dotquilt/svelte': patch
'@dotquilt/angular': patch
---

TextLoader now draws characters when a formatter has put its value on a line of its own in the HTML. The line breaks, which the browser collapses, used to turn the placeholder into a plain field of marks.
