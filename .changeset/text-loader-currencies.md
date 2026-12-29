---
'dotquilt': patch
---

TextLoader spells out amounts in more currencies

- The character effect draws €, £, ¥ and ₹, and what `Intl.NumberFormat` puts around them: no-break spaces, the minus sign and the Swiss apostrophe. It also draws the en dash and °. An amount such as `48.120 €` used to show a plain field of marks instead. TableLoader cells accept the same characters.
