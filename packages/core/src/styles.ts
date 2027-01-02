import {
  customTiles,
  dotGrid,
  fillWidth,
  glowColor,
  glowMask,
  markColor,
  markShapes,
  markSize,
  outline,
  restOpacity,
  wholeBlock,
} from './internal/marks.js';
import { unstyledHold } from './internal/unstyled.js';

// A block is one line tall unless the page sizes it. The strut stands in for a
// `height`, which would beat an `aspect-ratio`, `inset: 0` or a stretched cell.
const strut = "content:'';display:block;height:1em";

/** The styles every skeleton shares. Lines draw their grid from the left,
 * and a circle (no `start`) sets its own size. */
export const skeletonSheet = (start?: 'line' | 'block'): readonly string[] => [
  `:host{display:block;${start ? `${fillWidth};` : ''}position:relative;overflow:hidden}:host .surface{position:absolute;inset:0;${dotGrid(start)};opacity:${restOpacity}}:host .pulse{position:absolute;inset:0;--dotquilt-color:${glowColor};opacity:0;mask:${glowMask}}:host .pulse>.surface{opacity:1}${customTiles(':host .surface', start)}:host [data-dotquilt-dissolve] circle{r:calc(${markSize}/2)}:host [data-dotquilt-dissolve] pattern>:is(rect,g){transform-box:fill-box;transform-origin:center}:host([hidden]){display:none}:host>svg{position:absolute;inset:0;width:100%;height:100%;fill:${markColor}}@media(forced-colors:none){${markShapes((mark) => `:host([mark=${mark}])`, '.surface', start)}:host([data-custom]) .surface{visibility:hidden}}@media(forced-colors:active){:host .surface{${outline};background:none}:host .pulse,:host>svg{display:none}}`,
  unstyledHold,
];
// Its own constant, so bundlers still drop a block's styles from other loaders.
const blockShape =
  ":host{border-radius:var(--dotquilt-radius,.375rem)}:host::before{content:'';display:block;height:1em}";
export const skeletonStyles: readonly string[] = /* @__PURE__ */ Object.freeze(
  /* @__PURE__ */ skeletonSheet('block').concat(
    blockShape,
    /* @__PURE__ */ wholeBlock(':host .surface'),
  ),
);
export { regionCss, regionStyles } from './region-styles.js';

// Static markup never runs idle, pointer or custom-drawing effects. The host's
// own rule is in the `base` layer: see static-catalog-styles.ts. Nested rules keep
// it under the 1 KB a block's inline styles may take.
export const staticSkeletonStyles: readonly string[] =
  /* @__PURE__ */ Object.freeze([
    `@layer base{dotquilt-skeleton-block{display:block;${fillWidth};position:relative;border-radius:var(--dotquilt-radius,.375rem);overflow:hidden}}dotquilt-skeleton-block:before{${strut}}dotquilt-skeleton-block [data-dotquilt-static]{position:absolute;inset:0;${dotGrid('block')};opacity:${restOpacity};@media(forced-colors:active){border:1px dotted}${wholeBlock()}}`,
  ]);

// A mark's rules ship only with markup that uses it (renderStatic), so pages
// without squares or dashes don't carry them.
export const staticSkeletonMarkStyles: readonly string[] =
  /* @__PURE__ */ Object.freeze([
    markShapes(
      (mark) => `dotquilt-skeleton-block[mark=${mark}]`,
      '[data-dotquilt-static]',
      'block',
    ) + customTiles('dotquilt-skeleton-block [data-dotquilt-static]', 'block'),
  ]);
