/**
 * Custom marks (design/custom-marks.md): an app's own small, single-colour
 * mark, drawn from SVG path data wherever a loader would draw dots. An app
 * defines it once, with `defineMark` from this entry (`dotquilt/marks`), and
 * names it like a built-in mark:
 *
 *   const rim = defineMark('rim', { path: 'M12 1a11 11 0 1 1 0 22…', viewBox: '0 0 24 24' });
 *   <dotquilt-skeleton-block mark="rim"></dotquilt-skeleton-block>
 *
 * Safe to import on the server: nothing here touches the DOM until a loader
 * draws the mark.
 */
import {
  addCustomMark,
  type CustomMark,
  customMark,
} from './internal/custom-marks.js';
import { LoaderConfigurationError } from './types.js';

export interface MarkDefinition {
  /** SVG path data (letters, numbers, spaces, commas, signs and dots), up to 4,096 characters. */
  readonly path: string;
  /** The path's coordinate box: `'minX minY width height'` or four numbers. */
  readonly viewBox: string | readonly [number, number, number, number];
  /** The square box each mark is fitted into, in px: 4 to 32. Default 12. */
  readonly size?: number | undefined;
  /** The space between marks, in px: 2 to 32. Default 6. */
  readonly gap?: number | undefined;
  /** How the path's overlapping parts fill. Default `'nonzero'`. */
  readonly fillRule?: 'nonzero' | 'evenodd' | undefined;
}

const keys = ['path', 'viewBox', 'size', 'gap', 'fillRule'];
const builtIn = ['dot', 'dash', 'square'];
/** Path data only: commands, numbers and separators, never markup. */
const pathData = /^\s*[Mm][MmZzLlHhVvCcSsQqTtAa\d\s.,eE+-]*$/;

const invalid = (message: string) =>
  new LoaderConfigurationError('invalid-mark', message);

function inRange(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
  label: string,
): number {
  if (value === undefined) return fallback;
  if (typeof value !== 'number' || !(value >= min && value <= max))
    throw invalid(`A mark's ${label} is a number of px from ${min} to ${max}`);
  return value;
}

function viewBoxOf(value: MarkDefinition['viewBox']): readonly number[] {
  const numbers =
    typeof value === 'string'
      ? value
          .trim()
          .split(/[\s,]+/)
          .map(Number)
      : Array.isArray(value)
        ? value.map(Number)
        : [];
  if (
    numbers.length !== 4 ||
    !numbers.every(Number.isFinite) ||
    !((numbers[2] as number) > 0 && (numbers[3] as number) > 0)
  )
    throw invalid('A viewBox is four numbers, with a width and height above 0');
  return numbers;
}

/** A short number for SVG attributes. */
const n = (value: number) => String(Math.round(value * 1e4) / 1e4);

const svgns = 'http://www.w3.org/2000/svg';
type Tree = readonly [
  tag: string,
  attributes: Readonly<Record<string, string>>,
  children?: readonly Tree[],
];
/** One description, drawn as DOM in the browser and as markup on the server. */
function toNode(document: Document, [tag, attributes, children]: Tree) {
  const element = document.createElementNS(svgns, tag) as SVGElement;
  for (const [key, value] of Object.entries(attributes))
    element.setAttribute(key, value);
  for (const child of children ?? []) element.append(toNode(document, child));
  return element;
}
function toMarkup([tag, attributes, children]: Tree): string {
  // Every value is built here from checked numbers and path data, so none
  // holds a quote or an angle bracket. Written as a browser serializes it, so
  // hydration compares equal markup.
  const list = Object.entries(attributes)
    .map(([key, value]) => ` ${key}="${value}"`)
    .join('');
  return `<${tag}${list}>${(children ?? []).map(toMarkup).join('')}</${tag}>`;
}

function create(name: string, definition: MarkDefinition): CustomMark {
  const path = definition.path;
  if (typeof path !== 'string' || path.length > 4096 || !pathData.test(path))
    throw invalid(
      'A path is SVG path data, starting with M, up to 4,096 characters',
    );
  const [minX, minY, width, height] = viewBoxOf(definition.viewBox) as [
    number,
    number,
    number,
    number,
  ];
  const size = inRange(definition.size, 12, 4, 32, 'size');
  const gap = inRange(definition.gap, 6, 2, 32, 'gap');
  const fillRule = definition.fillRule ?? 'nonzero';
  if (fillRule !== 'nonzero' && fillRule !== 'evenodd')
    throw invalid("A fillRule is 'nonzero' or 'evenodd'");
  const pitch = size + gap;
  // The path fills a size × size box, centred, keeping its proportions.
  const fit = size / Math.max(width, height),
    centreX = minX + width / 2,
    centreY = minY + height / 2;
  const transform = (x: number, y: number, scale: number, angle = 0) =>
    `translate(${n(x)} ${n(y)})${angle ? ` rotate(${n((angle * 180) / Math.PI)})` : ''} scale(${n(scale * fit)}) translate(${n(-centreX)} ${n(-centreY)})`;
  const tileTransform = transform(pitch / 2, pitch / 2, 1),
    singleTransform = transform(size / 2, size / 2, 1);
  const shape = (transform: string): Tree => [
    'path',
    { d: path, 'fill-rule': fillRule, transform },
  ];
  // The svgs carry a length as their font size, a presentation attribute a
  // strict CSP allows, so shared CSS can size and space them by `1em`.
  const tiles = (given: string): Tree => {
    // An id is a plain token in markup and in url(#…), whatever a framework gave.
    const id = given.replace(/[^\w-]/g, '_');
    return [
      'svg',
      {
        'data-dotquilt-mark': '',
        'aria-hidden': 'true',
        'font-size': n(pitch),
      },
      [
        [
          'defs',
          {},
          [
            [
              'pattern',
              {
                id,
                patternUnits: 'userSpaceOnUse',
                width: n(pitch),
                height: n(pitch),
              },
              [shape(tileTransform)],
            ],
          ],
        ],
        ['rect', { width: '100%', height: '100%', fill: `url(#${id})` }],
      ],
    ];
  };
  const single: Tree = [
    'svg',
    {
      'data-dotquilt-mark': '',
      'aria-hidden': 'true',
      'font-size': n(gap),
      width: n(size),
      height: n(size),
      viewBox: `0 0 ${n(size)} ${n(size)}`,
    },
    [shape(singleTransform)],
  ];
  let canvasPath: Path2D | undefined;
  return Object.freeze({
    name,
    size,
    gap,
    pitch,
    path,
    fillRule,
    transform,
    tileTransform,
    singleTransform,
    paint(context, x, y, scale, angle) {
      canvasPath ??= new Path2D(path);
      const k = scale * fit;
      context.translate(x, y);
      if (angle) context.rotate(angle);
      context.scale(k, k);
      context.translate(-centreX, -centreY);
      context.fill(canvasPath, fillRule);
    },
    tiles: (document, id) => toNode(document, tiles(id)) as SVGSVGElement,
    tilesMarkup: (id) => toMarkup(tiles(id)),
    patternMarkup: (id) => (tiles(id)[2] ?? []).map(toMarkup).join(''),
    single: (document) => toNode(document, single) as SVGSVGElement,
    singleMarkup: () => toMarkup(single),
  } satisfies CustomMark);
}

/** The parts of a definition that decide how it draws, for comparing two. */
const identity = (mark: CustomMark) =>
  `${mark.path}|${mark.transform(0, 0, 1)}|${mark.size}|${mark.gap}|${mark.fillRule}`;

/**
 * Defines a mark that loaders draw with `mark="<name>"`, and returns the name.
 * A name is lowercase letters, digits and hyphens, starting with a letter, up
 * to 32 characters, and can't be `dot`, `dash` or `square`. Defining a name
 * again with the same definition does nothing; a different one throws, as
 * `customElements.define` does.
 */
export function defineMark<const Name extends string>(
  name: Name,
  definition: MarkDefinition,
): Name {
  if (
    typeof name !== 'string' ||
    !/^[a-z][a-z\d-]{0,31}$/.test(name) ||
    builtIn.includes(name)
  )
    throw invalid(
      'A mark name is lowercase letters, digits and hyphens, starting with a letter, and not dot, dash or square',
    );
  if (!definition || typeof definition !== 'object')
    throw invalid('A mark needs a definition');
  for (const key of Object.keys(definition))
    if (!keys.includes(key)) throw invalid(`Unknown mark option: ${key}`);
  const mark = create(name, definition);
  const existing = customMark(name);
  if (existing) {
    if (identity(existing) === identity(mark)) return name;
    throw new LoaderConfigurationError(
      'mark-redefined',
      `The mark "${name}" is already defined differently`,
    );
  }
  addCustomMark(mark);
  return name;
}
