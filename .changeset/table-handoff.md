---
'dotquilt': minor
---

Tables and charts hand over smoothly when the real content has another height

- A table's rows pair with the real ones in order. Spare rows fade where they are and extra rows appear in place. Marks used to streak from the last row, over whatever followed the table.
- An empty state waits for the table's marks to fade.
- Charts, `dissolve()`, `fade()` and custom handoffs glide the page to its new height. It used to jump there in one frame.
- Images that load without a size, after the data arrived, make room for themselves. Cards used to grow over whatever followed the region until the handoff ended.
- Several charts in one region hand over together, also when one of them is out of view. The handoff used to stop at once.
