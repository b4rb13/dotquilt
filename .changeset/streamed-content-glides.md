---
'dotquilt': patch
'@dotquilt/react': patch
'@dotquilt/vue': patch
'@dotquilt/svelte': patch
'@dotquilt/angular': patch
---

Streamed content that is taller than its placeholder no longer jumps. A region now starts its handoff as the content arrives, not when the framework says so some frames later, so it glides from the placeholder's height. And when a refresh replaces the control that had the focus, such as a "Try again" button in a React transition, the region takes the focus instead of losing it to the page.
