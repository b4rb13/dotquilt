---
'dotquilt': patch
'@dotquilt/react': patch
'@dotquilt/vue': patch
'@dotquilt/svelte': patch
'@dotquilt/angular': patch
---

Handoffs keep their shape when placeholder and content differ in size.

- When cards grow, each card's marks move with it, and a line shows once its card has room for it. Before, marks crossed borders and gaps on the way.
- Text cut with an ellipsis gets one even set of marks, not two on top of each other.
- In a grid of pictures with too many marks to move, the placeholder's pictures darken with everything else.
- Padding on a `TableLoader` stays inside its width, so it can line up with a header above it. Two lines of a heading no longer read as one block of marks.
