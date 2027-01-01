---
'dotquilt': patch
'@dotquilt/react': patch
'@dotquilt/vue': patch
'@dotquilt/svelte': patch
'@dotquilt/angular': patch
---

Clear outlines in high-contrast mode (`forced-colors`). With `mark="square"` or `mark="dash"`, blocks, lines and charts showed nothing there. With dots the outline was faint, almost invisible around a chart, and a circle showed only four short pieces of it. Every outline is now whole, at full strength, and follows the placeholder's corners. The dots of a table and of TypingDots are stronger too.
