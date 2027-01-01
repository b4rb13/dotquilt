---
'dotquilt': minor
'@dotquilt/react': minor
'@dotquilt/vue': minor
'@dotquilt/svelte': minor
'@dotquilt/angular': minor
---

Data that arrives very early, on a slow connection, now wipes in and takes the dots away as it goes. Before, a first load like that showed the dots on top of the real text for most of a second. Handoff events of such a load report `dotquilt/wipe` as their `animation`, which was `dotquilt/dissolve`.
