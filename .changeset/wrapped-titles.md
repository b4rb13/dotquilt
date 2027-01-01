---
'dotquilt': minor
'@dotquilt/react': minor
'@dotquilt/vue': minor
'@dotquilt/svelte': minor
'@dotquilt/angular': minor
---

A TextLoader whose text wraps waits line by line. Each line shows its own characters, where the text will be. Before, a title on two or three lines, as most are on a phone, had a plain grid on its first line and nothing on the others. An empty TextLoader now holds the height its `mask` needs when it wraps, also in server HTML, so the page doesn't move when the text arrives.

Text over 256 characters showed nothing while it waited. It now gets a plain grid over all its lines, and no `missing-mask` warning.

Text over 24 characters waits without the faint marks between its letters. That is less than half the marks, so a screen full of titles still hands over letter by letter, where it used to reach the page's limit and wipe in.

A `<br>` in the text keeps its lines, so an address waits as three lines of characters. It used to turn the placeholder into a plain grid. A new line in `mask` starts a line too, for a loader that waits empty.
