---
"dotquilt": minor
"@dotquilt/react": minor
"@dotquilt/vue": minor
"@dotquilt/svelte": minor
"@dotquilt/angular": minor
---

Loading figures are easier to read. In a TextLoader each character now changes about twice a second and cross-fades in 200 ms, so most of them are clear at any moment. Before, about half were two characters drawn over each other. An amount no longer starts with a zero while it loads, and a unit's letters keep still: `00 min` used to run through random letters after the number. For the earlier pace, pass `animations={{ idle: scramble({ changesPerSecond: 3.6 }) }}`.
