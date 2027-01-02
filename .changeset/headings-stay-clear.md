---
'dotquilt': patch
'@dotquilt/react': patch
'@dotquilt/vue': patch
'@dotquilt/svelte': patch
'@dotquilt/angular': patch
---

Headings that the placeholder already shows stay clear of marks. In a list of `div` rows, or a table without a `<thead>`, the heading row counted as the first row of data, so every row's marks moved up by one, and the first row's landed on the headings. Headings whose columns take other widths with the data no longer get marks on top of them either.
