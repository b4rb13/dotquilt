---
'dotquilt': patch
---

TextLoader in a dialog that zooms in

- In Safari, a TextLoader that measured itself while its dialog was still zooming in could draw its marks up to a pixel off, or none at all. It now measures again when the zoom moved on in between.
