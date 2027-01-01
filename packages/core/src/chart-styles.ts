import {
  customStart,
  customTiles,
  dotGrid,
  markGap,
  markShapes,
  wholeField,
} from './internal/marks.js';
import { unstyledHold } from './internal/unstyled.js';

/**
 * The static field before upgrade: between the idle's faint floor and its
 * shaded area, so upgrading does not flash brighter or darker.
 */
const staticOpacity = 0.15;
export const chartStyles: readonly string[] = /* @__PURE__ */ Object.freeze([
  `:host{display:block;position:relative;width:100%;height:12rem;overflow:hidden}:host([hidden]){display:none}:host .surface{position:absolute;inset:0;gap:${markGap};${dotGrid('field')};opacity:${staticOpacity}}${markShapes((mark) => `:host([mark=${mark}])`, '.surface', 'field')}${wholeField(() => ':host .surface')}${wholeField((mark) => (mark ? `:host([mark=${mark}]) .surface` : ':host .surface'), ['square', 'dash'])}${customTiles(':host .surface')}${customStart(':host .surface')}:host > svg{position:relative;display:block;width:100%;height:100%;pointer-events:none}:host([data-custom]) .surface{visibility:hidden}:host :is([data-dotquilt-react-static],[data-dotquilt-wrapper-static]){display:none}@media(forced-colors:active){:host .surface{visibility:inherit;border:1px dotted CanvasText}:host > svg{display:none}}:host canvas[data-dotquilt-bitmap]{display:block;width:100%;height:100%;pointer-events:none}`,
  unstyledHold,
]);
// Static rules also apply while the element's external stylesheet loads
// (`:state(unstyled)`); browsers without custom states ignore that part.
export const staticChartStyles: readonly string[] =
  /* @__PURE__ */ Object.freeze([
    `@layer base{:where(dotquilt-chart-loader:is(:not(:defined),:state(unstyled))){display:block;position:relative;width:100%;height:12rem;overflow:hidden}}dotquilt-chart-loader:is(:not(:defined),:state(unstyled))[hidden]{display:none}dotquilt-chart-loader:is(:not(:defined),:state(unstyled)) [data-dotquilt-static]{position:absolute;inset:0;gap:${markGap};${dotGrid('field')};opacity:${staticOpacity}}@media(forced-colors:active){dotquilt-chart-loader:is(:not(:defined),:state(unstyled)) [data-dotquilt-static]{border:1px dotted CanvasText}}${wholeField(() => 'dotquilt-chart-loader:is(:not(:defined),:state(unstyled)) [data-dotquilt-static]')}`,
  ]);

// A mark's rules ship only with markup that uses it (renderStatic), so pages
// without squares or dashes don't carry them.
const staticField =
  'dotquilt-chart-loader:is(:not(:defined),:state(unstyled)) [data-dotquilt-static]';
export const staticChartMarkStyles: readonly string[] =
  /* @__PURE__ */ Object.freeze([
    markShapes(
      (mark) =>
        `dotquilt-chart-loader:is(:not(:defined),:state(unstyled))[mark=${mark}]`,
      '[data-dotquilt-static]',
      'field',
    ) +
      wholeField(
        (mark) =>
          mark ? staticField.replace(' [', `[mark=${mark}] [`) : staticField,
        ['square', 'dash'],
      ) +
      customTiles(staticField) +
      customStart(staticField),
  ]);
