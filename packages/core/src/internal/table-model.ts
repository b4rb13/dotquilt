import type { TableCell, TableColumn, TableInput } from '../table.js';
import { customMark } from './custom-marks.js';
import { type MarkShape, shapes } from './marks.js';
export const cellKinds = /* @__PURE__ */ Object.freeze([
  'text',
  'number',
  'badge',
  'date',
]);
const defaults: readonly TableColumn[] = /* @__PURE__ */ Object.freeze([
  Object.freeze({ kind: 'text' as const, width: 1 }),
  Object.freeze({ kind: 'text' as const, width: 1 }),
  Object.freeze({ kind: 'text' as const, width: 1 }),
]);
/** Whether a column's content sits at its end, as numbers do unless told. */
export const atEnd = (
  kind: string,
  align: TableColumn['align'] = kind === 'number' ? 'end' : 'start',
): boolean => align === 'end';
/** The `columns` attribute, such as `text:2 number:start` or `3`, as its list. */
const readColumns = (value: string) =>
  value
    .trim()
    // A count alone: that many of text. 21 is enough to report the limit.
    .replace(/^\d+$/, (count) => 'text '.repeat(Math.min(+count, 21)).trim())
    .split(/[\s,]+/)
    .map((column) => {
      const [kind, ...rest] = column.split(':');
      const align = /^[se]/.test(rest.at(-1) ?? '') ? rest.pop() : undefined;
      return {
        kind: kind as TableColumn['kind'],
        width: Number(rest.length > 1 ? Number.NaN : (rest[0] ?? 1)),
        align: align as TableColumn['align'],
      };
    });
/** The list as its attribute. */
export const columnsText = (columns: readonly TableColumn[]): string =>
  columns
    .map(({ kind, width = 1, align }) =>
      [kind, width === 1 ? '' : width, align].filter(Boolean).join(':'),
    )
    .join(' ');
export function tableColumns(
  input: readonly TableColumn[] | string | number | undefined,
  report: (code: string) => void = () => {},
): readonly TableColumn[] {
  if (input === undefined) return defaults;
  try {
    const value = typeof input === 'object' ? input : readColumns(`${input}`);
    if (!Array.isArray(value) || !value.length) throw new TypeError();
    if (value.length > 20) report('table-limit');
    return Object.freeze(
      Array.from(value.slice(0, 20), (c) => {
        const kind = c?.kind,
          width = c?.width ?? 1,
          align = c?.align;
        if (
          !cellKinds.includes(kind) ||
          !Number.isFinite(width) ||
          width <= 0 ||
          !['start', 'end', undefined].includes(align)
        )
          throw new TypeError();
        return Object.freeze(align ? { kind, width, align } : { kind, width });
      }),
    );
  } catch {
    report('invalid-columns');
    return defaults;
  }
}
export const tableRows = (value: number, columns: number): number =>
  Math.min(
    Number.isInteger(value) && value > 0 ? value : 5,
    100,
    Math.floor(1000 / columns),
  );
export const tableHeight = (value: number): number =>
  Number.isFinite(value) && value > 0 && value <= Number.MAX_SAFE_INTEGER / 100
    ? value
    : 32;
/** Normalize weighted columns once per geometry snapshot, not once per row. */
function columnLayout(width: number, columns: readonly TableColumn[]) {
  const max = Math.max(...columns.map((c) => c.width ?? 1));
  const total = columns.reduce((n, c) => n + (c.width ?? 1) / max, 0);
  let x = 0;
  return columns.map((c) => {
    const w = width * ((c.width ?? 1) / max / total);
    const out = { x, width: w, kind: c.kind, align: c.align };
    x += w;
    return out;
  });
}
const noGlyphs = /* @__PURE__ */ Object.freeze([]);
export function tableCells(
  width: number,
  rows: number,
  height: number,
  columns: readonly TableColumn[],
  rtl = false,
): TableInput {
  const layout = columnLayout(width, columns),
    cells: TableCell[] = [];
  for (let r = 0; r < rows; r++)
    for (const [c, col] of layout.entries())
      cells.push(
        Object.freeze({
          bounds: Object.freeze({
            x: rtl ? width - col.x - col.width : col.x,
            y: r * height,
            width: col.width,
            height,
          }),
          text: '',
          baseline: (r + 0.7) * height,
          tone: 'base',
          rowId: `row-${r}`,
          rowIndex: r,
          columnIndex: c,
          kind: col.kind,
          align: col.align,
          glyphs: noGlyphs,
        }),
      );
  return Object.freeze({ kind: 'table', cells: Object.freeze(cells), rtl });
}
/** Each bar's start and length in a column of this kind, as shares of it. */
const staticBars = ({
  kind,
  align,
}: TableColumn): readonly (readonly [start: number, length: number])[] => {
  const [starts, length] =
    kind === 'date'
      ? [[0.02, 0.25, 0.48], 0.16]
      : [[0.02], kind === 'badge' ? 0.42 : 0.68];
  const shift = atEnd(kind, align)
    ? 0.93 - length - (starts.at(-1) as number)
    : 0;
  return starts.map((start) => [start + shift, length] as const);
};
/**
 * The table before JavaScript, one path per column: each cell's two rows of
 * dots, where the idle (`tableField`) draws them. The outline stretches to the
 * table's width while its strokes keep their size, so the dots stay round and
 * evenly spaced; the stylesheet sets their size and spacing (`staticDots`), so
 * an app's own apply. Only the idle's few pixels of cell padding become shares
 * of the column here. A table with more than 300 bars gets solid ones in the
 * same places: their markup is as short for any number of rows.
 */
export function tableStaticParts(
  rows: number,
  height: number,
  columns: readonly TableColumn[],
): readonly Readonly<Record<string, string>>[] {
  const dots =
    rows * columns.reduce((n, c) => n + staticBars(c).length, 0) <= 300;
  const short = (n: number) => +n.toFixed(1);
  // From the top of the first dots to the bottom of the second.
  const thick = Math.min(13.4, height);
  return columnLayout(100, columns).map(({ x, width, ...column }) => {
    const bars = staticBars(column).map(
      ([start, length]) =>
        [short(x + width * start), short(width * length)] as const,
    );
    if (!dots)
      return Object.freeze({
        d: bars
          .map(
            ([from, size]) =>
              `M${short(from + size / 2)} ${short((height - thick) / 2)}V${rows * height}`,
          )
          .join(''),
        'stroke-width': String(bars[0]?.[1]),
        'stroke-dasharray': `${thick} ${short(height - thick)}`,
      });
    // One line of dots, then back to its start and `down` to the next. Every
    // row is the same text, so the table compresses to almost nothing.
    const left = bars[0]?.[0] ?? 0;
    const line = (down: number) => {
      let at = left,
        out = '';
      for (const [from, size] of bars) {
        if (from > at) out += `m${short(from - at)} 0`;
        out += `h${size}`;
        at = from + size;
      }
      return `${out}m${short(left - at)} ${down}`;
    };
    const d = `M${left} ${short(height / 2 - 4.5)}${(line(9) + line(short(height - 9))).repeat(rows)}`;
    return Object.freeze({
      d,
      'stroke-linecap': 'round',
      'stroke-dashoffset': '4.5',
      'vector-effect': 'non-scaling-stroke',
    });
  });
}
/**
 * The static table drawing squares, dashes or a custom mark. One pattern tile,
 * a row tall, holds the cell's marks and fills every bar, so
 * the markup is as short for any number of rows. The bars are svgs of their
 * own: a pattern starts at its svg's corner, so each starts on a whole mark,
 * and the stylesheet ends it on one.
 */
export interface StaticTableMarks {
  readonly id: string;
  /** The distance between marks across: the font size. */
  readonly pitch: number;
  /** The tile's width, in px. */
  readonly width: number;
  /** The tile's height, in px. */
  readonly rowHeight: number;
  /** Attributes of each `<path>` in the tile. */
  readonly paths: readonly Readonly<Record<string, string>>[];
  /** Where each bar starts and how long it is, in percent of the table. */
  readonly bars: readonly Readonly<{ x: string; width: string }>[];
}
export function tableStaticMarks(
  mark: Exclude<MarkShape, 'dot'>,
  id: string,
  rowHeight: number,
  columns: readonly TableColumn[],
): StaticTableMarks {
  const custom = typeof mark !== 'string';
  const pitch = custom ? mark.pitch : shapes[mark].across;
  // Two squares to a tile: WebKit rounds a tile to whole pixels. A third, just
  // before it, comes in where a right-to-left page turns the tile's marks.
  const width = mark === 'square' ? 2 * pitch : pitch;
  const middle = rowHeight / 2;
  let paths: Record<string, string>[];
  if (custom)
    paths = [
      {
        d: mark.path,
        fill: 'currentColor',
        'fill-rule': mark.fillRule,
        stroke: 'none',
        transform: mark.transform(pitch / 2, middle, 1),
      },
    ];
  else {
    // Drawn as strokes, in the outline's own colour: a small square with thick
    // round corners, or a line with round ends.
    const { height, down, radius, ...shape } = shapes[mark];
    const square = mark === 'square';
    const inner = +(shape.width - 2 * radius).toFixed(2);
    const left = +((pitch - inner) / 2).toFixed(2);
    paths = [middle - down / 2, middle + down / 2].map((y) => ({
      d: square
        ? [left - pitch, left, left + pitch]
            .map(
              (x) =>
                `M${x} ${+(y - inner / 2).toFixed(2)}h${inner}v${inner}h-${inner}z`,
            )
            .join('')
        : `M${left} ${y}h${inner}`,
      'stroke-width': String(square ? 2 * radius : height),
      'stroke-dasharray': 'none',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    }));
  }
  return {
    id,
    pitch,
    width,
    rowHeight,
    paths,
    bars: columnLayout(100, columns).flatMap(({ x, width, ...column }) =>
      staticBars(column).map(([start, length]) => ({
        x: `${+(x + width * start).toFixed(2)}%`,
        width: `${+(width * length).toFixed(2)}%`,
      })),
    ),
  };
}
/** What the static table's svg holds for these marks, as markup. */
export function tableMarksMarkup(marks: StaticTableMarks): string {
  const paths = marks.paths
    .map(
      (path) =>
        `<path ${Object.entries(path)
          .map(([name, value]) => `${name}="${value}"`)
          .join(' ')}></path>`,
    )
    .join('');
  const bars = marks.bars
    .map(
      ({ x, width }) =>
        `<svg x="${x}" width="${width}" overflow="visible"><rect width="100%" height="100%" fill="url(#${marks.id})" stroke="none"></rect></svg>`,
    )
    .join('');
  return `<defs><pattern id="${marks.id}" patternUnits="userSpaceOnUse" width="${marks.width}" height="${marks.rowHeight}"><g>${paths}</g></pattern></defs>${bars}`;
}
export function staticTableSVG(
  doc: Document,
  rows: number,
  height: number,
  columns: readonly TableColumn[],
): SVGSVGElement {
  const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [k, v] of Object.entries({
    'data-table-static': '',
    class: 'surface',
    'aria-hidden': 'true',
    part: 'surface',
    width: '100%',
    height: String(rows * height),
    viewBox: `0 0 100 ${rows * height}`,
    preserveAspectRatio: 'none',
    fill: 'none',
    stroke: 'currentColor',
    opacity: '.25',
  }))
    svg.setAttribute(k, v);
  for (const attrs of tableStaticParts(rows, height, columns)) {
    const path = doc.createElementNS(svg.namespaceURI, 'path');
    for (const [k, v] of Object.entries(attrs)) path.setAttribute(k, v);
    svg.append(path);
  }
  return svg;
}

export interface StaticTableLayout {
  readonly rows: number;
  readonly rowHeight: number;
  /** Attributes of each `<path>` in the static outline, in drawing order. */
  readonly parts: readonly Readonly<Record<string, string>>[];
  /** Set instead of `parts` for squares, dashes and custom marks. */
  readonly marks?: StaticTableMarks | undefined;
}
/**
 * The static table outline for the given options, normalized the same way
 * TableLoader normalizes them. Pure and DOM-free, so framework adapters can
 * render the identical server markup without registering the element. For
 * another mark than the dot, give its name and an id that is unique on the
 * page; `marks` then holds the drawing, in an svg without a `viewBox`.
 */
export function staticTableLayout(
  rows = 5,
  rowHeight = 32,
  columns?: readonly TableColumn[] | string | number,
  mark?: string,
  id = '',
): StaticTableLayout {
  const normalized = tableColumns(columns);
  const count = tableRows(rows, normalized.length);
  const height = tableHeight(rowHeight);
  const shape =
    customMark(mark) ??
    (mark === 'square' || mark === 'dash' ? mark : undefined);
  return {
    rows: count,
    rowHeight: height,
    parts: shape ? [] : tableStaticParts(count, height, normalized),
    marks: shape && tableStaticMarks(shape, id, height, normalized),
  };
}
