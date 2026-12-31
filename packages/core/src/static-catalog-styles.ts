import {
  circleEdge,
  customLine,
  customStart,
  customTextLines,
  customTiles,
  customTypingDots,
  dotGrid,
  fitLines,
  lineHeight,
  lineTrim,
  markColor,
  markLineHeights,
  markShapes,
  restOpacity,
  typingGap,
  typingShapes,
  typingSize,
  wholeCircle,
  wholeCircleMarks,
} from './internal/marks.js';

// Each host's own rule is in the `base` layer, so a page's class always wins, as
// it does over the shadow styles once the element is defined. Tailwind 4 keeps
// its utilities in a layer after `base`, and any rule outside a layer would beat
// them: `w-3/5` would do nothing until the element was defined.
const staticDots = `${dotGrid()};opacity:${restOpacity}`;
const staticLineDots = `${dotGrid('0 0')};opacity:${restOpacity}`;
export const staticLineStyles: readonly string[] =
  /* @__PURE__ */ Object.freeze([
    `@layer base{dotquilt-skeleton-line{display:block;width:100%;height:${lineHeight};position:relative;border-radius:999px;overflow:hidden}}dotquilt-skeleton-line [data-dotquilt-static]{display:block;position:absolute;inset:0;${staticLineDots}}@media(forced-colors:active){dotquilt-skeleton-line [data-dotquilt-static]{border:1px dotted CanvasText}}${lineTrim(() => 'dotquilt-skeleton-line', '[data-dotquilt-static]', ['dot'])}`,
  ]);
// Built inside a pure call, so bundlers drop it from loaders without a circle.
export const staticCircleStyles: readonly string[] = /* @__PURE__ */ (() =>
  Object.freeze([
    `@layer base{dotquilt-skeleton-circle{display:block;width:2.5rem;aspect-ratio:1;position:relative;border-radius:50%;overflow:hidden;${circleEdge}}}@media(forced-colors:active){dotquilt-skeleton-circle{mask:none}}dotquilt-skeleton-circle [data-dotquilt-static]{display:block;position:absolute;inset:0;${staticDots}}@media(forced-colors:active){dotquilt-skeleton-circle [data-dotquilt-static]{border:1px dotted CanvasText}}${wholeCircle('dotquilt-skeleton-circle', '[data-dotquilt-static]')}`,
  ]))();
// `[fit=text][fit]` beats the line height of squares and dashes, which comes
// later (staticTextMarkStyles). A custom mark's own height beats both.
// While the external stylesheet loads (`:state(unstyled)`), a slot projects the
// fallback and sits between it and the host, so `gap: inherit` would not reach
// the host's gap; the fallback then uses the host's default gap directly.
export const staticTextStyles: readonly string[] =
  /* @__PURE__ */ Object.freeze([
    `@layer base{dotquilt-skeleton-text{display:grid;position:relative;gap:.5em}}dotquilt-skeleton-text [data-dotquilt-static],dotquilt-skeleton-text :is([data-dotquilt-react-static],[data-dotquilt-wrapper-static]){display:grid;gap:inherit}dotquilt-skeleton-text:state(unstyled) [data-dotquilt-static],dotquilt-skeleton-text:state(unstyled) :is([data-dotquilt-react-static],[data-dotquilt-wrapper-static]){gap:.5em}dotquilt-skeleton-text [data-dotquilt-static-line]{display:block;height:${lineHeight};border-radius:999px;${staticLineDots}}@media(forced-colors:active){dotquilt-skeleton-text [data-dotquilt-static-line]{outline:1px dotted CanvasText}}${lineTrim(() => 'dotquilt-skeleton-text', '[data-dotquilt-static-line]', ['dot'])}${fitLines('dotquilt-skeleton-text[fit=text][fit]', '[data-dotquilt-static]', '[data-dotquilt-static-line]')}`,
  ]);
export const staticTypingStyles: readonly string[] =
  /* @__PURE__ */ Object.freeze([
    `@layer base{dotquilt-typing-dots{display:inline-flex;align-items:center;height:1em}}dotquilt-typing-dots [data-dotquilt-static]{display:inline-flex;align-items:center;gap:${typingGap}}dotquilt-typing-dots .dot{display:block;width:${typingSize};height:${typingSize};border-radius:50%;background:${markColor};opacity:.3}@media(forced-colors:active){dotquilt-typing-dots .dot{background:CanvasText}}`,
  ]);

// A mark's rules ship only with markup that uses it (renderStatic), so pages
// without squares, dashes or custom marks don't carry them. Custom marks need
// only the shared rules, never one per mark (design/custom-marks.md).
const staticLine = 'dotquilt-skeleton-line [data-dotquilt-static]';
export const staticLineMarkStyles: readonly string[] =
  /* @__PURE__ */ Object.freeze([
    markShapes(
      (mark) => `dotquilt-skeleton-line[mark=${mark}]`,
      '[data-dotquilt-static]',
      '0 0',
    ) +
      `@layer base{${markLineHeights((mark) => `dotquilt-skeleton-line[mark=${mark}]`)}}` +
      lineTrim(
        (mark) => `dotquilt-skeleton-line[mark=${mark}]`,
        '[data-dotquilt-static]',
        ['square', 'dash'],
      ) +
      customTiles(staticLine) +
      customStart(staticLine),
    // Its own rule: a browser without :has() drops only this one.
    customLine(
      'dotquilt-skeleton-line:has([data-dotquilt-static]>svg[data-dotquilt-mark])',
      '[data-dotquilt-static]',
    ),
  ]);
const staticCircle = 'dotquilt-skeleton-circle [data-dotquilt-static]';
export const staticCircleMarkStyles: readonly string[] = /* @__PURE__ */ (() =>
  Object.freeze([
    markShapes(
      (mark) => `dotquilt-skeleton-circle[mark=${mark}]`,
      '[data-dotquilt-static]',
    ) +
      customTiles(staticCircle) +
      wholeCircleMarks(
        (mark) => `dotquilt-skeleton-circle${mark ? `[mark=${mark}]` : ''}`,
        '[data-dotquilt-static]',
      ),
  ]))();
export const staticTextMarkStyles: readonly string[] =
  /* @__PURE__ */ Object.freeze([
    markShapes(
      (mark) => `dotquilt-skeleton-text[mark=${mark}]`,
      '[data-dotquilt-static-line]',
      '0 0',
    ) +
      markLineHeights(
        (mark) =>
          `dotquilt-skeleton-text[mark=${mark}] [data-dotquilt-static-line]`,
      ) +
      lineTrim(
        (mark) => `dotquilt-skeleton-text[mark=${mark}]`,
        '[data-dotquilt-static-line]',
        ['square', 'dash'],
      ) +
      customTextLines(
        'dotquilt-skeleton-text [data-dotquilt-static-line][data-dotquilt-static-line]',
      ),
  ]);
export const staticTypingMarkStyles: readonly string[] =
  /* @__PURE__ */ Object.freeze([
    typingShapes((mark) => `dotquilt-typing-dots[mark=${mark}]`, '.dot') +
      customTypingDots('dotquilt-typing-dots', '.dot'),
    // Custom marks are spaced by their own gap, not the flex gap.
    'dotquilt-typing-dots [data-dotquilt-static]:has(>.dot[data-mark]){gap:0}',
  ]);

/**
 * A server-rendered region until its element registers: a block, like the
 * element, so its margins hold, showing only the layer its state calls for.
 */
export const staticRegionStyles: readonly string[] =
  /* @__PURE__ */ Object.freeze([
    '@layer base{:where(dotquilt-region:not(:defined)){display:flow-root}}dotquilt-region:not(:defined)[hidden],dotquilt-region:not(:defined):not([state=pending])>[slot=placeholder],dotquilt-region:not(:defined):not([state=refreshing])>[slot=refresh-indicator]{display:none}',
  ]);
