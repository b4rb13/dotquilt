---
'dotquilt': minor
'@dotquilt/react': minor
'@dotquilt/angular': minor
---

TableLoader's server markup draws dots where the live table draws them. It drew one solid bar in the middle of each column, so every bar jumped sideways and up when JavaScript took over. The dots follow `--dotquilt-dot-size` and `--dotquilt-dot-gap`, each column's kind, and the reading direction. Tables with more than 300 bars keep solid ones, now in the same places.
