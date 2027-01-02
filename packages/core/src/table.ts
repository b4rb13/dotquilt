import type { Animations, Rect } from './animations.js';
import {
  DenseLoader,
  type PointerResponse,
  type Projector,
} from './internal/dense-loader.js';
import { node, register, upgradeProperties } from './internal/dom.js';
import type { Preset } from './internal/preset.js';
import { tablePreset } from './internal/preset.js';
import { capturePresetData } from './internal/preset-data.js';
import { defaultRows, defaultShimmer } from './internal/table-definitions.js';
import { tableAppearance } from './internal/table-field.js';
import {
  staticTableSVG,
  tableCells,
  tableColumns,
  tableHeight,
  tableRows,
} from './internal/table-model.js';
import {
  emptyTableInput,
  tableProjection,
} from './internal/table-projection.js';
import { tableStyles } from './table-styles.js';
import type { Motion, StylePolicy } from './types.js';

export type { Rect } from './animations.js';

export type TableCellKind = 'text' | 'number' | 'badge' | 'date';
export type TableCellAlign = 'start' | 'end';
export interface TableColumn {
  readonly kind: TableCellKind;
  readonly width?: number;
  /** The side its content sits on: `end` for a number, `start` otherwise. */
  readonly align?: TableCellAlign | undefined;
}
export interface TableCell {
  readonly bounds: Rect;
  readonly text: string;
  readonly baseline: number;
  readonly tone: 'base' | 'accent';
  readonly rowId: string;
  readonly rowIndex: number;
  readonly columnIndex: number;
  readonly kind: TableCellKind;
  readonly align?: TableCellAlign | undefined;
  readonly glyphs: readonly import('./animations.js').GlyphCell[];
}
export interface TableInput {
  readonly kind: 'table';
  readonly cells: readonly TableCell[];
  /** Placeholder rows on a right-to-left page: bars start at a cell's right edge. */
  readonly rtl?: boolean;
}
export type TableTargetGeometry =
  | TableInput
  | Readonly<{ kind: 'points'; points: readonly import('./chart.js').Point[] }>
  | Readonly<{ kind: 'rects'; rects: readonly Rect[] }>;
export type TableTargetProvider = (
  bounds: Readonly<{ width: number; height: number }>,
) => TableTargetGeometry | null;
export type TablePreset = import('./internal/preset.js').Preset<'table'>;

export class TableLoader extends DenseLoader<'table', TableTargetProvider> {
  static override observedAttributes = [
    ...DenseLoader.observedAttributes,
    'rows',
    'row-height',
    'columns',
  ];
  protected readonly family = 'table';
  protected readonly styles = tableStyles;
  protected readonly appearanceKey = tableAppearance;
  protected readonly emptyInput = emptyTableInput;
  protected defaultIdle() {
    return defaultShimmer;
  }
  protected defaultHandoff() {
    return defaultRows;
  }
  /**
   * The outline and the painters share one grid cell inside a frame that
   * spans exactly the content box, so padding or an app's display rule never
   * shifts the dots away from the geometry they were measured for.
   */
  protected createSurface(document: Document): Node {
    const frame = node(document, 'div', {
      class: 'f',
      'data-dotquilt-frame': '',
    });
    frame.append(
      staticTableSVG(document, this.rows, this.rowHeight, this.columns),
    );
    return frame;
  }
  protected projector(
    provider: TableTargetProvider | undefined,
  ): Projector<'table'> {
    return (bounds, report) => tableProjection(provider, bounds, report);
  }
  /** Before a handoff projects real cells, idle motion draws placeholder rows. */
  protected override surfaceInput(input: TableInput, width: number) {
    if (input.cells.length) return input;
    const rtl =
      this.ownerDocument.defaultView?.getComputedStyle(this).direction ===
      'rtl';
    return tableCells(width, this.rows, this.rowHeight, this.columns, rtl);
  }
  protected override capturePreset(value: Preset<'table'>): Preset<'table'> {
    return capturePresetData(value, 'table', () => tablePreset);
  }
  protected override prepareConnection(): void {
    upgradeProperties(this, ['rows', 'rowHeight', 'columns']);
  }
  protected override settled(): void {
    this.clearSurface();
  }

  #columns: readonly TableColumn[] = tableColumns(undefined);
  get columns(): readonly TableColumn[] {
    return this.#columns;
  }
  /** A list, its short form (`text:2 number date`), or a count of text columns. */
  set columns(value: readonly TableColumn[] | string | number | undefined) {
    this.#columns = tableColumns(
      value ?? this.getAttribute('columns') ?? undefined,
      (code) => this.report(code, 'columns'),
    );
    this.#updateStatic();
    this.refresh();
  }
  /**
   * How many rows to show, counting the header row if the real table has one.
   * Up to 100, and up to 1,000 cells.
   * @default 5
   */
  get rows(): number {
    return tableRows(
      Number(this.getAttribute('rows') ?? 5),
      this.#columns.length,
    );
  }
  set rows(value: number | undefined) {
    if (value === undefined) this.removeAttribute('rows');
    else this.setAttribute('rows', String(value));
  }
  /**
   * Row height in pixels.
   * @default 32
   */
  get rowHeight(): number {
    return tableHeight(Number(this.getAttribute('row-height') ?? 32));
  }
  set rowHeight(value: number | undefined) {
    if (value === undefined) this.removeAttribute('row-height');
    else this.setAttribute('row-height', String(value));
  }

  override attributeChangedCallback(
    name: string,
    old: string | null,
    value: string | null,
  ): void {
    if (
      value !== null &&
      ((name === 'rows' &&
        !(
          Number.isInteger(Number(value)) &&
          Number(value) > 0 &&
          Number(value) <=
            Math.min(100, Math.floor(1000 / this.#columns.length))
        )) ||
        (name === 'row-height' && tableHeight(Number(value)) !== Number(value)))
    )
      this.invalidOption(name);
    if (old !== value && (name === 'rows' || name === 'row-height')) {
      this.clearSurface();
      this.#updateStatic();
    }
    if (old !== value && name === 'columns') this.columns = undefined;
    super.attributeChangedCallback(name, old, value);
  }
  override connectedCallback(): void {
    super.connectedCallback();
    // Text metrics change once web fonts arrive. During a handoff the
    // handoff watches its own content and targets for real size changes, so
    // a font that moved nothing must not end it.
    this.listen(this.ownerDocument.fonts, 'loadingdone', () => {
      if (this.owner?.presentation === 'handoff') return;
      this.owner?.refresh();
      this.refresh();
    });
  }

  update(
    patch: Readonly<{
      rows?: number | undefined;
      rowHeight?: number | undefined;
      columns?: readonly TableColumn[] | string | number | undefined;
      speed?: number | undefined;
      pointerResponse?: PointerResponse | undefined;
      animations?: Animations<'table'> | undefined;
      preset?: TablePreset | undefined;
      targetProvider?: TableTargetProvider | undefined;
      motion?: Motion | undefined;
      stylePolicy?: StylePolicy | undefined;
    }>,
  ): void {
    this.applyOptions(patch);
  }
  protected override get optionNames(): readonly string[] {
    return [...super.optionNames, 'rows', 'rowHeight', 'columns'];
  }

  #updateStatic(): void {
    const old = this.shadowRoot?.querySelector('[data-table-static]');
    if (old)
      old.replaceWith(
        staticTableSVG(
          this.ownerDocument,
          this.rows,
          this.rowHeight,
          this.columns,
        ),
      );
  }
}
export {
  type StaticTableLayout,
  type StaticTableMarks,
  staticTableLayout,
  tableMarksMarkup,
} from './internal/table-model.js';
export function registerTableLoader(): void {
  register('dotquilt-table-loader', TableLoader);
}
export { refreshStyles } from './internal/element.js';
export type { PointerResponse } from './internal/pointer.js';
