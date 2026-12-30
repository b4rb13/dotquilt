---
name: Dotquilt
description: A dark, quiet site where the loaders are the picture.
colors:
  bg: "#050708"
  surface: "#0c1012"
  subtle: "#171d1f"
  ink: "#f9fbfb"
  muted: "#9ca8ab"
  faint: "#8b979a"
  line: "rgb(255 255 255 / 0.09)"
  line-2: "rgb(255 255 255 / 0.17)"
  accent: "#65d2d2"
  accent-ink: "#061116"
  accent-soft: "#10282a"
  mark: "#a2a9ab"
  mark-glow: "#65d2d2"
  positive: "#7cd0a4"
  negative: "#ff7a7c"
  warning: "#e3bb74"
  info: "#a3bff0"
typography:
  display:
    fontFamily: "Inter Variable, Segoe UI, system-ui, sans-serif"
    fontWeight: 500
    letterSpacing: "-0.045em"
  body:
    fontFamily: "Inter Variable, Segoe UI, system-ui, sans-serif"
    fontSize: "0.9375rem"
    lineHeight: 1.65
  mono:
    fontFamily: "Geist Mono Variable, Menlo, monospace"
    fontSize: "0.8125rem"
  social-card:
    fontFamily: "Inter, sans-serif"
    fontWeight: 500
  social-card-mono:
    fontFamily: "Geist Mono, monospace"
    fontWeight: 500
rounded:
  sm: "8px"
  md: "14px"
  lg: "18px"
---

# Dotquilt site design: "Horizon"

The decisions and the light palette are in [design/SPEC.md](../../design/SPEC.md); values are in [design/tokens.css](../../design/tokens.css). This file says how the site applies them. The colours above are the dark theme, the one a first visit sees.

The social cards (`src/lib/og.ts`) are drawn at build time from the fixed-weight files of the same two faces, so they are named without "Variable".

## Overview

A near-black page, large plain sentences, and loaders at work. Nothing decorates: when a surface moves, it is loading or arriving.

## Layout

- Landing pages (home, playground, examples, pricing) run edge to edge with a 32 px gutter, 16 px on phones. Their hero is a large left-aligned sentence with its lead text at the right.
- A section starts with its headline. No labels above headings, no numbered sections.
- Docs keep Starlight's three columns, and one column of text from the title down.

## Surfaces

- `bg` for the page and header, `surface` inside a 1 px `line` for cards, `subtle` for the current page and quiet fills. No shadow except on menus and search.
- One teal thing per view beyond charts: the primary action, or the selected choices of a control panel.

## Controls

- Islands use the shadcn/ui parts in `src/components/ui`, inside `<div class="ui not-content">`. Static pages use `.home-button` (`src/styles/home.css`), which looks the same.
- Hover and selection ease over 320 ms on the settle curve. A press scales to 0.97. Focus is a 2 px teal outline.
- A copy button keeps its width when it says "Copied". Choices are chips in a radio group; sliders show their value beside the name.
- 44 px targets on phones. Forced colours show the selection with the system's own highlight.

## Motion

- The landscape on the home page follows the scroll. It drifts for four seconds after the last input, then rests.
- Demos load when they come into view. Reduced motion shows everything loaded, and nothing travels.

## Do and don't

- **Do** let a visitor hold, slow or replay a demo.
- **Do** keep every word in the server's HTML; hydrate only what is used.
- **Don't** put gradients in text, stripes beside cards, or glows behind them.
- **Don't** write a colour anywhere but in the tokens.
