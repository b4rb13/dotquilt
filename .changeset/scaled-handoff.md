---
'dotquilt': patch
---

Handoffs inside a scaled page or dialog

- Skeletons, TypingDots and TableLoader hand over at the right place and size inside a CSS transform: an app that scales its canvas, or a dialog that is still zooming in when its data arrives. Their marks used to be scaled twice, so at half size they moved in a quarter of the space.
- In Safari, a handoff that starts while a dialog is zooming in plays to its end. It used to stop at once and show the content without the animation.
