---
'dotquilt': minor
'@dotquilt/react': minor
'@dotquilt/vue': minor
'@dotquilt/svelte': minor
'@dotquilt/angular': minor
---

TableLoader's columns have a short form: `<TableLoader rows={5} columns="text:2 number date" />`, each kind with its share of the width after a colon. It works in every package, and in HTML as an attribute: `<dotquilt-table-loader rows="5" columns="text:2 number date">`. A plain page no longer needs a script for them. `renderStatic` writes the attribute too, so a server-rendered table keeps its columns once the script has loaded, where it used to fall back to three equal ones.
