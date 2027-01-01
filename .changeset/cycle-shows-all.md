---
'dotquilt': patch
'@dotquilt/react': patch
'@dotquilt/vue': patch
'@dotquilt/svelte': patch
'@dotquilt/angular': patch
---

The chart idle `cycle()` reaches all three of its shapes. It held each for 3.2 seconds, and idle motion rests after four, so scatter never showed. It now holds each for one second; pass `holdMs: 3200` for the old pace.

The element reference, which editors show, now says what `cycle` and `timing.easing` really do, and no longer lists the dot size and gap for TextLoader, which never followed them.
