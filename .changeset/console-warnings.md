---
'dotquilt': minor
'@dotquilt/react': minor
'@dotquilt/vue': minor
'@dotquilt/svelte': minor
'@dotquilt/angular': minor
---

Mistakes show in the browser console. A wrong option, a region with no placeholder, a mark that isn't defined, a TextLoader with nothing to draw or two versions of Dotquilt on one page now warn once, with the value, the element and a link to the fix. Before, they only dispatched `dotquilt-error`, which still fires. A wrong `revealTargets`, such as a list of bare elements, warns too, where it threw or broke the handoff later.
