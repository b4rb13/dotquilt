import type { TableCell, TableColumn, TableInput } from '../table.js';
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
export function tableColumns(
  value: readonly TableColumn[] | undefined,
  report: (code: string) => void = () => {},
): readonly TableColumn[] {
  if (value === undefined) return defaults;
  try {
    if (!Array.isArray(value) || !value.length) throw new TypeError();
    if (value.length > 20) report('table-limit');
    return Object.freeze(
      Array.from(value.slice(0, 20), (c) => {
        const kind = c?.kind,
          width = c?.width ?? 1;
        if (!cellKinds.includes(kind) || !Number.isFinite(width) || width <= 0)
          throw new TypeError();
        return Object.freeze({ kind, width });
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
    const out = { x, width: w, kind: c.kind };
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
          glyphs: noGlyphs,
        }),
      );
  return Object.freeze({ kind: 'table', cells: Object.freeze(cells), rtl });
}
/** Each bar's start and length in a column of this kind, as shares of it. */
const staticBars = (
  kind: TableColumn['kind'],
): readonly (readonly [start: number, length: number])[] =>
  kind === 'date'
    ? [0.02, 0.25, 0.48].map((start) => [start, 0.16] as const)
    : [
        [
          kind === 'number' ? 0.3 : 0.02,
          kind === 'badge' ? 0.42 : 0.68,
        ] as const,
      ];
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
    rows * columns.reduce((n, c) => n + staticBars(c.kind).length, 0) <= 300;
  const short = (n: number) => +n.toFixed(1);
  // From the top of the first dots to the bottom of the second.
  const thick = Math.min(13.4, height);
  return columnLayout(100, columns).map(({ x, width, kind }) => {
    const bars = staticBars(kind).map(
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
}
/**
 * The static table outline for the given options, normalized the same way
 * TableLoader normalizes them. Pure and DOM-free, so framework adapters can
 * render the identical server markup without registering the element.
 */
export function staticTableLayout(
  rows = 5,
  rowHeight = 32,
  columns?: readonly TableColumn[],
): StaticTableLayout {
  const normalized = tableColumns(columns);
  const count = tableRows(rows, normalized.length);
  const height = tableHeight(rowHeight);
  return {
    rows: count,
    rowHeight: height,
    parts: tableStaticParts(count, height, normalized),
  };
}
