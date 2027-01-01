import {
  circleEdge,
  customLine,
  customStart,
  customTextLines,
  fitLines,
  lineHeight,
  lineRows,
  lineTrim,
  markLineHeights,
  wholeCircle,
  wholeCircleMarks,
} from './internal/marks.js';
import { skeletonSheet, skeletonStyles } from './styles.js';

/** Lines and text start from the same sheet. */
const lineStyles = /* @__PURE__ */ skeletonSheet('line');

export const skeletonLineStyles: readonly string[] =
  /* @__PURE__ */ Object.freeze(
    /* @__PURE__ */ lineStyles.concat(
      `:host{height:${lineHeight};border-radius:0}:host::before{content:none}${markLineHeights((mark) => `:host([mark=${mark}])`)}${lineTrim(':host', '.surface')}${lineRows(':host', '.surface')}${customStart(':host .surface')}`,
      // Its own rule: a browser without custom states drops only this one.
      customLine(':host(:state(custom-mark))', '.surface'),
    ),
  );
// Built inside a pure call, so bundlers drop it from loaders without a circle.
export const skeletonCircleStyles: readonly string[] = /* @__PURE__ */ (() =>
  Object.freeze(
    skeletonStyles.concat(
      `:host{width:2.5rem;height:auto;aspect-ratio:1;border-radius:50%;${circleEdge}}:host::before{content:none}@media(forced-colors:active){:host{mask:none}}${wholeCircle(':host', '.surface', 'svg[data-dotquilt-dissolve]')}${wholeCircleMarks((mark) => (mark ? `:host([mark=${mark}])` : ':host'), '.surface', 'svg[data-dotquilt-dissolve]')}:host>svg:not([data-dotquilt-dissolve]){${circleEdge}}`,
    ),
  ))();
export const skeletonTextStyles: readonly string[] =
  /* @__PURE__ */ Object.freeze(
    /* @__PURE__ */ lineStyles.concat(
      // Chrome can give breathing lines the style it cached while a former load's
      // content hid them. A rule that only moving lines match avoids that.
      `:host [data-dotquilt-dissolve]>svg{border-radius:999px}:host{height:auto;overflow:visible;display:grid;gap:.5em;border-radius:0}:host::before{content:none}:host .lines{display:grid;gap:inherit}:host([data-moving]) .lines{visibility:inherit}:host .lines.pulse{position:absolute;inset:0}:host .line{box-sizing:border-box;height:${lineHeight};position:relative;border-radius:999px;overflow:hidden}${markLineHeights((mark) => `:host([mark=${mark}]) .line`)}${fitLines(':host([fit=text])', '.lines', '.line')}${lineTrim(':host', '.line')}${customTextLines(':host .line')}`,
    ),
  );
export { typingStyles } from './typing-styles.js';
