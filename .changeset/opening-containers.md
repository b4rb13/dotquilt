---
'dotquilt': patch
---

Loaders in dialogs, accordions and tabs

- A loader in an accordion that grows from no height starts moving. It used to stay still, with a chart or a table showing its plain fallback.
- A TextLoader in a dialog that zooms in keeps its marks at the size of the text. They used to stay at the size they had when the zoom began.
- A chart or table in a dialog that zooms in goes back to drawing on Canvas once the zoom is over. It used to go on drawing SVG elements, which takes much more work on every frame.
