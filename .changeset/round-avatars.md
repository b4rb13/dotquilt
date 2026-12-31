---
'dotquilt': minor
'@dotquilt/react': minor
'@dotquilt/vue': minor
'@dotquilt/svelte': minor
'@dotquilt/angular': minor
---

- SkeletonText takes `fit="text"`: a placeholder of three lines is exactly as tall as three lines of the text around it, with no CSS of your own. A heading gets up to five rows of marks, as many as cover its letters, and keeps them while its text lands. It works in every package and in server HTML.
- Small avatars look round. A SkeletonCircle under 45 px was a square or a plus of dots; its dots now shrink with it. At 56 and 72 px it no longer comes to a point, and Safari no longer draws a hairline along its edge.
- A `--dotquilt-dot-size` set in `rem` or `em` keeps its size when a skeleton hands over. The dots used to shrink to almost nothing.
- A chart's placeholder ends on its last whole column and row of marks, in the browser and in server HTML. Its edges used to cut marks in half.
