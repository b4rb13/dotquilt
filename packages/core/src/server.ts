import {
  skeletonCircleStyles,
  skeletonLineStyles,
  skeletonTextStyles,
  typingStyles,
} from './catalog-styles.js';
import {
  chartStyles,
  staticChartMarkStyles,
  staticChartStyles,
} from './chart-styles.js';
import { boundedCount, lineWidths } from './internal/count.js';
import { type CustomMark, customMark } from './internal/custom-marks.js';
import { patternId } from './internal/custom-surface.js';
import { capturePreset, type Preset } from './internal/preset.js';
import {
  columnsText,
  staticTableLayout,
  tableColumns,
  tableMarksMarkup,
} from './internal/table-model.js';
import {
  staticCircleMarkStyles,
  staticCircleStyles,
  staticLineMarkStyles,
  staticLineStyles,
  staticRegionStyles,
  staticTextMarkStyles,
  staticTextStyles,
  staticTypingMarkStyles,
  staticTypingStyles,
} from './static-catalog-styles.js';
import {
  regionStyles,
  skeletonStyles,
  staticSkeletonMarkStyles,
  staticSkeletonStyles,
} from './styles.js';
import { staticTableStyles, tableStyles } from './table-styles.js';
import {
  staticTextLoaderMarkStyles,
  staticTextLoaderStyles,
  textStyles,
} from './text-styles.js';
import {
  LoaderConfigurationError,
  type LoadingState,
  type Mark,
  type MarkName,
  marks,
  type StylePolicy,
} from './types.js';

export type { StylePolicy } from './types.js';
export {
  chartStyles,
  skeletonCircleStyles,
  skeletonLineStyles,
  skeletonTextStyles,
  staticChartMarkStyles,
  staticChartStyles,
  staticCircleMarkStyles,
  staticCircleStyles,
  staticLineMarkStyles,
  staticLineStyles,
  staticRegionStyles,
  staticSkeletonMarkStyles,
  staticTableStyles,
  staticTextLoaderMarkStyles,
  staticTextLoaderStyles,
  staticTextMarkStyles,
  staticTextStyles,
  staticTypingMarkStyles,
  staticTypingStyles,
  tableStyles,
  textStyles,
  typingStyles,
};
/** Fields every kind takes. */
export interface StaticCommon {
  /**
   * More attributes for the element, such as `id`, `class` or an option this
   * description has no field for. `true` writes an empty attribute; `false`
   * and `undefined` leave it out.
   */
  readonly attributes?: Readonly<
    Record<string, string | number | boolean | undefined>
  >;
}
export type DecorativeDescription = StaticCommon & Decoration;
type Decoration =
  | Readonly<{
      kind: 'table-loader';
      preset?: Preset<'table'>;
      rows?: number;
      rowHeight?: number;
      /** A list, or the attribute's short form: `text:2 number date`. */
      columns?: readonly import('./table.js').TableColumn[] | string | number;
      mark?: MarkName;
      stylePolicy?: StylePolicy;
    }>
  | Readonly<{
      kind: 'chart-loader';
      preset?: Preset<'chart'>;
      variant?: import('./chart.js').ChartVariant;
      /** A CSS selector for the shapes the real chart draws. */
      target?: string;
      /** How many bars, or groups of points, the chart has: 1 to 40. */
      bars?: number;
      mark?: MarkName;
      stylePolicy?: StylePolicy;
    }>
  | {
      [K in 'skeleton-block' | 'skeleton-line' | 'skeleton-circle']: Readonly<{
        kind: K;
        preset?: Preset<'skeleton'>;
        mark?: MarkName;
        stylePolicy?: StylePolicy;
      }>;
    }['skeleton-block' | 'skeleton-line' | 'skeleton-circle']
  | Readonly<{
      kind: 'skeleton-text';
      preset?: Preset<'skeleton'>;
      lines?: number;
      fit?: import('./skeleton-text.js').TextFit;
      widths?: readonly number[];
      mark?: MarkName;
      stylePolicy?: StylePolicy;
    }>
  | Readonly<{
      kind: 'typing-dots';
      preset?: Preset<'typing'>;
      count?: number;
      mark?: MarkName;
      stylePolicy?: StylePolicy;
    }>;

export { regionStyles, skeletonStyles, staticSkeletonStyles };
export type StaticDescription = DecorativeDescription | (StaticCommon & Owner);
type Owner =
  | Readonly<{
      kind: 'text-loader';
      preset?: Preset<'text'>;
      text?: string | number;
      mask?: string;
      state?: LoadingState;
      mark?: MarkName;
      stylePolicy?: StylePolicy;
    }>
  | Readonly<{
      kind: 'region';
      preset?: Preset<'region'>;
      state?: LoadingState;
      label?: string;
      /** A loader, or trusted HTML that holds several. */
      placeholder?: DecorativeDescription | string;
      /** Your content, as trusted HTML: escape any data in it first. */
      content?: string;
      stylePolicy?: StylePolicy;
    }>;
const escapeHTML = (value: string): string =>
  value.replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        char
      ] ?? char,
  );
function style(
  css: readonly string[],
  policy: StylePolicy | undefined,
): string {
  if (
    policy?.mode === 'inline' &&
    policy.nonce !== undefined &&
    (typeof policy.nonce !== 'string' || policy.nonce.length > 256)
  )
    throw new LoaderConfigurationError('invalid-style-policy', 'Invalid nonce');
  if (policy?.mode === 'external') {
    if (
      typeof policy.href !== 'string' ||
      policy.href.length > 2048 ||
      !/^(https?:\/\/|\/[^/]|\.\.?\/)/.test(policy.href)
    )
      throw new LoaderConfigurationError(
        'invalid-style-policy',
        'Invalid stylesheet URL',
      );
    return `<link data-dotquilt-style rel="stylesheet" href="${escapeHTML(policy.href)}">`;
  }
  if (policy && policy.mode !== 'inline')
    throw new LoaderConfigurationError(
      'invalid-style-policy',
      'Invalid style policy',
    );
  return css
    .map(
      (text) =>
        `<style data-dotquilt-style${policy?.nonce ? ` nonce="${escapeHTML(policy.nonce)}"` : ''}>${text}</style>`,
    )
    .join('');
}
/**
 * Renders only library decoration. Applications render real content using
 * their own templates. A custom mark must be defined (dotquilt/marks) before
 * markup that names it is rendered.
 */
export function renderStatic(description: StaticDescription): string {
  // The shape the static marks use; the default dot needs no attribute.
  const html = renderDescription(description);
  const mark = shapeOf(description);
  const { attributes, stylePolicy: policy } = description;
  // The element reads its style policy from its host, as the packages' does.
  // First: the browser keeps the first of two attributes with one name.
  const all = {
    ...(mark && { mark }),
    ...(policy?.mode === 'external'
      ? { 'data-dotquilt-style-href': policy.href }
      : policy?.nonce && { nonce: policy.nonce }),
  };
  return html.replace(
    /^(<dotquilt-[a-z-]+)([^>]*)/,
    (_, tag: string, own: string) =>
      tag + written(all) + own + written(attributes ?? {}),
  );
}
function written(attributes: Readonly<Record<string, unknown>>): string {
  return Object.entries(attributes)
    .map(([name, value]) => {
      if (!/^[a-z_][\w:.-]*$/i.test(name) || /^on/i.test(name))
        throw new LoaderConfigurationError(
          'invalid-static-description',
          `Invalid attribute name: ${name}`,
        );
      if (value === undefined || value === null || value === false) return '';
      return ` ${name}="${value === true ? '' : escapeHTML(String(value))}"`;
    })
    .join('');
}
/**
 * A square, dash or defined custom mark this markup draws, or undefined for
 * the default dot. A name that isn't defined throws, like any invalid mark.
 */
function shapeOf(description: StaticDescription): MarkName | undefined {
  const mark = (description as { mark?: unknown } | undefined)?.mark;
  if (mark === undefined || mark === 'dot' || description.kind === 'region')
    return undefined;
  if (
    !marks.includes(mark as Mark) &&
    !(typeof mark === 'string' && customMark(mark))
  )
    throw new LoaderConfigurationError('invalid-option', 'Invalid mark');
  return mark as MarkName;
}
/** The custom mark this markup draws, if any. */
function customOf(description: StaticDescription): CustomMark | undefined {
  return customMark(shapeOf(description));
}
/**
 * A static surface: empty for dots, squares and dashes, whose stylesheet
 * draws them, and holding the tiles of a custom mark. Each piece of markup
 * gets its own pattern id.
 */
function staticSurface(custom: CustomMark | undefined): string {
  return custom
    ? `<span data-dotquilt-static data-mark="${custom.name}">${custom.tilesMarkup(patternId('dotquilt-mark-s'))}</span>`
    : '<span data-dotquilt-static></span>';
}
/** A mark's rules ship only with markup that uses it, keeping default output small. */
function marked(
  css: readonly string[],
  markCss: readonly string[],
  description: StaticDescription,
): readonly string[] {
  return shapeOf(description) ? [...css, ...markCss] : css;
}
/** TypingDots' static dots, each holding one custom mark if it names one. */
function staticDots(count: number, custom: CustomMark | undefined): string {
  return (
    custom
      ? `<i class="dot" data-mark="${custom.name}">${custom.singleMarkup()}</i>`
      : '<i class="dot"></i>'
  ).repeat(count);
}
function renderDescription(description: StaticDescription): string {
  if (
    !description ||
    ![
      'skeleton-block',
      'skeleton-line',
      'skeleton-circle',
      'skeleton-text',
      'typing-dots',
      'region',
      'text-loader',
      'chart-loader',
      'table-loader',
    ].includes(description.kind)
  )
    throw new LoaderConfigurationError(
      'invalid-static-description',
      'Unsupported static description',
    );
  const preset =
    description.preset === undefined
      ? undefined
      : capturePreset(
          description.preset,
          description.kind.startsWith('skeleton-')
            ? 'skeleton'
            : description.kind === 'typing-dots'
              ? 'typing'
              : description.kind === 'region'
                ? 'region'
                : description.kind === 'text-loader'
                  ? 'text'
                  : description.kind === 'chart-loader'
                    ? 'chart'
                    : 'table',
        );
  if (description.kind === 'table-loader') {
    const { rows, rowHeight, parts, marks } = staticTableLayout(
      description.rows,
      description.rowHeight,
      description.columns,
      shapeOf(description),
      patternId('dotquilt-mark-s'),
    );
    const height = rows * rowHeight;
    const drawn = marks
      ? tableMarksMarkup(marks)
      : parts
          .map(
            (attrs) =>
              `<path ${Object.entries(attrs)
                .map(([k, v]) => `${k}="${escapeHTML(v)}"`)
                .join(' ')}></path>`,
          )
          .join('');
    // The element keeps these columns once its script has loaded.
    const columns = description.columns
      ? ` columns="${columnsText(tableColumns(description.columns))}"`
      : '';
    return `<dotquilt-table-loader rows="${rows}" row-height="${rowHeight}"${columns} aria-hidden="true" data-dotquilt-surface>${style(staticTableStyles, description.stylePolicy)}<svg data-dotquilt-static width="100%" height="${height}"${marks ? ` font-size="${marks.pitch}"` : ` viewBox="0 0 100 ${height}" preserveAspectRatio="none"`} fill="none" stroke="currentColor" opacity=".25">${drawn}</svg></dotquilt-table-loader>`;
  }
  if (description.kind === 'chart-loader') {
    const variant = description.variant ?? preset?.variant ?? 'line';
    if (!['line', 'bar', 'scatter'].includes(variant))
      throw new LoaderConfigurationError(
        'invalid-static-description',
        'Invalid chart variant',
      );
    const { bars, target } = description;
    if (
      (bars !== undefined &&
        !(Number.isInteger(bars) && bars >= 1 && bars <= 40)) ||
      (target !== undefined && typeof target !== 'string')
    )
      throw new LoaderConfigurationError(
        'invalid-static-description',
        'Invalid chart bars or target',
      );
    return `<dotquilt-chart-loader variant="${variant}"${description.variant === undefined && preset?.variant !== undefined ? ` data-dotquilt-preset-variant="${variant}"` : ''}${written({ bars, target })} aria-hidden="true" data-dotquilt-surface>${style(marked(staticChartStyles, staticChartMarkStyles, description), description.stylePolicy)}${staticSurface(customOf(description))}</dotquilt-chart-loader>`;
  }
  if (description.kind === 'text-loader') {
    const state = description.state ?? 'ready';
    if (
      !['ready', 'pending', 'refreshing'].includes(state) ||
      (description.text !== undefined &&
        typeof description.text !== 'string' &&
        typeof description.text !== 'number') ||
      (typeof description.text === 'number' &&
        !Number.isFinite(description.text)) ||
      (description.mask !== undefined && typeof description.mask !== 'string')
    )
      throw new LoaderConfigurationError(
        'invalid-static-description',
        'Invalid text description',
      );
    const value = String(description.text ?? '');
    const requestedMask = description.mask ?? value;
    const mask = requestedMask.length <= 256 ? requestedMask : '';
    return `<dotquilt-text-loader state="${state}" mask="${escapeHTML(mask)}">${style(marked(staticTextLoaderStyles, staticTextLoaderMarkStyles, description), description.stylePolicy)}<span slot="placeholder" data-dotquilt-text-placeholder aria-hidden="true" inert>${escapeHTML(mask)}</span><span data-dotquilt-text-content${state === 'pending' ? ' aria-hidden="true" inert' : ''}>${escapeHTML(value)}</span></dotquilt-text-loader>`;
  }
  if (description.kind === 'skeleton-block')
    return `<dotquilt-skeleton-block aria-hidden="true" data-dotquilt-surface>${style(marked(staticSkeletonStyles, staticSkeletonMarkStyles, description), description.stylePolicy)}${staticSurface(customOf(description))}</dotquilt-skeleton-block>`;
  if (
    description.kind === 'skeleton-line' ||
    description.kind === 'skeleton-circle'
  ) {
    const css =
      description.kind === 'skeleton-line'
        ? marked(staticLineStyles, staticLineMarkStyles, description)
        : marked(staticCircleStyles, staticCircleMarkStyles, description);
    return `<dotquilt-${description.kind} aria-hidden="true" data-dotquilt-surface>${style(css, description.stylePolicy)}${staticSurface(customOf(description))}</dotquilt-${description.kind}>`;
  }
  if (description.kind === 'skeleton-text') {
    const lines = boundedCount(description.lines ?? 3, 3, 50);
    const widths = lineWidths(
      lines,
      Array.isArray(description.widths) ? description.widths : [],
    );
    // SVG geometry attributes are data, not inline style; strict CSP needs no
    // per-instance CSS. A line drawing a custom mark holds its tiles and
    // carries its pitch as its font size.
    const custom = customOf(description);
    const content = widths.map(
      (width) =>
        `<svg data-dotquilt-static-line aria-hidden="true" width="${width * 100}%" height="14"${custom ? ` data-mark="${custom.name}" font-size="${custom.pitch}">${custom.patternMarkup(patternId('dotquilt-mark-s'))}` : '>'}</svg>`,
    );
    return `<dotquilt-skeleton-text lines="${lines}"${description.fit === 'text' ? ' fit="text"' : ''} aria-hidden="true" data-dotquilt-surface>${style(marked(staticTextStyles, staticTextMarkStyles, description), description.stylePolicy)}<span data-dotquilt-static>${content.join('')}</span></dotquilt-skeleton-text>`;
  }
  if (description.kind === 'typing-dots') {
    const count = boundedCount(description.count ?? preset?.count ?? 3, 3, 8);
    return `<dotquilt-typing-dots count="${count}"${description.count === undefined && preset?.count !== undefined ? ` data-dotquilt-preset-count="${count}"` : ''} aria-hidden="true" data-dotquilt-surface>${style(marked(staticTypingStyles, staticTypingMarkStyles, description), description.stylePolicy)}<span data-dotquilt-static>${staticDots(count, customOf(description))}</span></dotquilt-typing-dots>`;
  }
  if (description.label !== undefined && typeof description.label !== 'string')
    throw new LoaderConfigurationError(
      'invalid-static-description',
      'Label must be text',
    );
  const state = description.state ?? 'ready';
  if (
    !['ready', 'pending', 'refreshing'].includes(state) ||
    (description.label?.length ?? 0) > 1024
  )
    throw new LoaderConfigurationError(
      'invalid-static-description',
      'Invalid region state or label',
    );
  const { content = '', placeholder: loading } = description;
  if (typeof content !== 'string')
    throw new LoaderConfigurationError(
      'invalid-static-description',
      'Content must be HTML',
    );
  // HTML may hold blocks, which a span can't.
  const tag = typeof loading === 'string' ? 'div' : 'span';
  const placeholder = loading
    ? `<${tag} slot="placeholder" data-dotquilt-placeholder${state === 'ready' ? ' hidden' : ''}>${typeof loading === 'string' ? loading : renderStatic(loading)}</${tag}>`
    : '';
  return `<dotquilt-region state="${state}"${description.label ? ` aria-label="${escapeHTML(description.label)}"` : ''}>${style(staticRegionStyles, description.stylePolicy)}${placeholder}${content}</dotquilt-region>`;
}
