---
'dotquilt': patch
---

- SkeletonText's lines are as visible during their idle motion as after it. They were drawn at about a third of their strength for the first four seconds.
- `pointer-response="lift"` goes on answering after the idle motion rests, and works on skeletons with a custom idle or when a preset asks for it.
- In Safari, the marks of a handoff start exactly where the placeholder's marks were at every width. They could be up to half a mark off.
