---
'dotquilt': minor
'@dotquilt/react': minor
'@dotquilt/vue': minor
'@dotquilt/svelte': minor
'@dotquilt/angular': minor
---

A TextLoader whose text wraps waits line by line. Each line shows its own characters, where the text will be. Before, a title on two or three lines, as most are on a phone, had a plain grid on its first line and nothing on the others. An empty TextLoader now holds the height its `mask` needs when it wraps, also in server HTML, so the page doesn't move when the text arrives.

Text over 256 characters showed nothing while it waited. It now gets a plain grid over all its lines, and no `missing-mask` warning.

A TextLoader that cuts its own text with `text-overflow: ellipsis`, such as one with Tailwind's `truncate`, shows the "…" once it has loaded.
