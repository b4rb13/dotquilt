---
'dotquilt': patch
'@dotquilt/react': patch
'@dotquilt/vue': patch
'@dotquilt/svelte': patch
'@dotquilt/angular': patch
---

Loaders survive a page that is morphed. Turbo's morphing refresh, LiveView, Livewire and htmx's morph make the page match the server's HTML, and used to take away the attributes the elements gave themselves: after that a region lost its role for screen readers, and its next load faded in instead of taking the content's shape. The elements now put them back. In React, placeholders are also hidden from screen readers as they should be: React wrote an empty `aria-hidden`, which counts as not set.
