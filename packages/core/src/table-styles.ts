import {
  markColor,
  markGap,
  markPitches,
  markSize,
  restOpacity,
} from './internal/marks.js';
import { unstyledHold } from './internal/unstyled.js';

// The dots of the static outline (`tableStaticParts`), as round line ends.
const staticDots = `stroke:${markColor};opacity:${restOpacity};stroke-width:${markSize};stroke-dasharray:0 calc(${markSize} + ${markGap})`;
// The frame fills a taller host with `height: 100%`, not `min-height`: WebKit
// resolves a grid item's percentage min-height against the row's previous
// size, so the host kept its old height when the rows shrank.
export const tableStyles: readonly string[] = /* @__PURE__ */ Object.freeze([
  `:host{display:grid;position:relative;width:100%;overflow:hidden}:host([hidden]){display:none}:host [data-table-static]{grid-area:1/1;display:block;width:100%;min-width:0;gap:${markGap};background-size:calc(${markSize} + ${markGap}) calc(${markSize} + ${markGap});${staticDots}}${markPitches((mark) => `:host([mark=${mark}])`, '[data-table-static]')}:host(:dir(rtl)) [data-table-static]{transform:scaleX(-1)}:host .f{display:grid;min-width:0;height:100%}:host .f > svg[data-dotquilt-painter]{grid-area:1/1;contain:size;display:block;width:100%;height:100%;pointer-events:none}:host([data-custom]) [data-table-static]{visibility:hidden}:host :is([data-dotquilt-react-static],[data-dotquilt-wrapper-static]){display:none}@media(forced-colors:active){:host [data-table-static]{visibility:inherit;stroke:CanvasText}:host svg[data-dotquilt-painter]{display:none}}:host canvas[data-dotquilt-bitmap]{display:block;width:100%;height:100%;pointer-events:none}`,
  unstyledHold,
]);
// Static rules also apply while the element's external stylesheet loads
// (`:state(unstyled)`); browsers without custom states ignore that part.
export const staticTableStyles: readonly string[] =
  /* @__PURE__ */ Object.freeze([
    `:where(dotquilt-table-loader:is(:not(:defined),:state(unstyled))){display:block;position:relative;width:100%;overflow:hidden}dotquilt-table-loader:is(:not(:defined),:state(unstyled))[hidden]{display:none}dotquilt-table-loader:is(:not(:defined),:state(unstyled)) [data-dotquilt-static]{display:block;width:100%;${staticDots}}dotquilt-table-loader:dir(rtl) [data-dotquilt-static]{transform:scaleX(-1)}@media(forced-colors:active){dotquilt-table-loader:is(:not(:defined),:state(unstyled)) [data-dotquilt-static]{stroke:CanvasText}}`,
  ]);
