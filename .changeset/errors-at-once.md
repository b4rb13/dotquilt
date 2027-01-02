---
'dotquilt': patch
'@dotquilt/react': patch
'@dotquilt/vue': patch
'@dotquilt/svelte': patch
'@dotquilt/angular': patch
---

An error message shows at once by itself. When the first thing that arrives in a region is a `role="alert"`, it replaces the placeholder without the handoff, in a React `SuspenseRegion` too. You no longer need `timing={failed ? { duration: 0 } : undefined}`; code that has it keeps working. To let an alert arrive with the handoff, set a `duration` yourself. An icon with `aria-hidden="true"` before the alert doesn't change that.
