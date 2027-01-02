---
'dotquilt': patch
'@dotquilt/react': patch
'@dotquilt/vue': patch
'@dotquilt/svelte': patch
'@dotquilt/angular': patch
---

Words and avatars hand over more cleanly in lists:

- A name keeps its marks beside a tag, a highlighted word or a key. The tag used to take the whole line's place, or both drew their marks on top of each other.
- A placeholder avatar that the content doesn't have fades as words land on it, instead of waiting under them.
- An avatar that moves to the other end of its row stays round on the way.
- A progress bar or slider keeps its marks when the label beside it is shorter or longer than the placeholder's.
- A heading with a gradient in its letters is as wide as its words, not as its column.
