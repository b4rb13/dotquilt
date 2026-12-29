---
'dotquilt': patch
---

Large charts and pages with many loaders

- ChartLoader draws its whole line at any size. A large or very dense chart used to run out of marks partway across, or lose its line altogether and report `animation-failed`. It now spreads its marks out to fit.
- About 40 charts and tables on one page draw on Canvas, up from about 10, and so do large ones on sharp screens. The rest are drawn as SVG elements, which takes much more work on every frame.
