import {
  ChangeDetectionStrategy,
  Component,
  input,
  ViewEncapsulation,
} from '@angular/core';
import type { Animations } from 'dotquilt';
import type { PointerResponse } from 'dotquilt/table';
import {
  type TableLoader as NativeTableLoader,
  registerTableLoader,
  type TableColumn,
  type TablePreset,
  type TableTargetProvider,
} from 'dotquilt/table';
import { staticTableLayout } from 'dotquilt/wrapper';
import { first, MarkLoader } from './host';
import { tableCss } from './styles.generated';

/** Rows of marks shaped like your columns. */
@Component({
  selector: 'dotquilt-table-loader',
  template: `<span data-dotquilt-wrapper-static aria-hidden="true"
    ><svg
      data-dotquilt-static=""
      width="100%"
      [attr.height]="initial().height"
      [attr.viewBox]="initial().layout.marks ? null : '0 0 100 ' + initial().height"
      [attr.preserveAspectRatio]="initial().layout.marks ? null : 'none'"
      [attr.font-size]="initial().layout.marks?.pitch ?? null"
      fill="none"
      stroke="currentColor"
      opacity="0.25"
    >
      @if (initial().layout.marks; as marks) {
        <svg:defs
          ><svg:pattern
            [attr.id]="marks.id"
            patternUnits="userSpaceOnUse"
            [attr.width]="marks.width"
            [attr.height]="marks.rowHeight"
            ><svg:g>
              @for (path of marks.paths; track $index) {
                <svg:path
                  [attr.d]="path['d']"
                  [attr.fill]="path['fill'] ?? null"
                  [attr.fill-rule]="path['fill-rule'] ?? null"
                  [attr.stroke]="path['stroke'] ?? null"
                  [attr.transform]="path['transform'] ?? null"
                  [attr.stroke-width]="path['stroke-width'] ?? null"
                  [attr.stroke-dasharray]="path['stroke-dasharray'] ?? null"
                  [attr.stroke-linecap]="path['stroke-linecap'] ?? null"
                  [attr.stroke-linejoin]="path['stroke-linejoin'] ?? null"
                />
              }
            </svg:g></svg:pattern
        ></svg:defs>
        @for (bar of marks.bars; track $index) {
          <svg:svg
            [attr.x]="bar.x"
            [attr.width]="bar.width"
            overflow="visible"
            ><svg:rect
              width="100%"
              height="100%"
              [attr.fill]="'url(#' + marks.id + ')'"
              stroke="none"
          /></svg:svg>
        }
      }
      @for (part of initial().layout.parts; track $index) {
        <svg:path
          [attr.d]="part['d']"
          [attr.stroke-width]="part['stroke-width'] ?? null"
          [attr.stroke-dasharray]="part['stroke-dasharray'] ?? null"
          [attr.stroke-linecap]="part['stroke-linecap'] ?? null"
          [attr.stroke-dashoffset]="part['stroke-dashoffset'] ?? null"
          [attr.vector-effect]="part['vector-effect'] ?? null"
        />
      }
    </svg></span
  >`,
  styles: [tableCss],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'aria-hidden': 'true',
    'data-dotquilt-surface': '',
    motion: 'paused',
    '[attr.rows]': 'initial().layout.rows',
    '[attr.row-height]': 'initial().layout.rowHeight',
    '[attr.mark]': 'mark() ?? null',
    '[attr.nonce]': "policyAttribute('nonce')",
    '[attr.data-dotquilt-style-href]':
      "policyAttribute('data-dotquilt-style-href')",
  },
})
export class TableLoader extends MarkLoader<NativeTableLoader> {
  /**
   * How many rows to show, counting the header row if the real table has one.
   * Up to 100, and up to 1,000 cells.
   * @default 5
   */
  readonly rows = input<number>();
  /**
   * Row height in pixels.
   * @default 32
   */
  readonly rowHeight = input<number>();
  /** What each column holds and its share of the width: a list, or `text:2 number date`. */
  readonly columns = input<readonly TableColumn[] | string | number>();
  /**
   * How fast the glow moves, up to 4.
   * @default 1
   */
  readonly speed = input<number>();
  /**
   * How the marks answer a mouse or pen: `lift` lights them, `grow` swells
   * them, `part` moves them aside, `gather` draws them in, `ripple` sends rings
   * out and `trail` lights the path.
   * @default 'none'
   */
  readonly pointerResponse = input<PointerResponse>();
  /** The idle and handoff animations, built-in or from `defineAnimation()`. */
  readonly animations = input<Animations<'table'>>();
  /**
   * A named bundle of options from `definePreset()`. Explicit options win over
   * it.
   */
  readonly preset = input<TablePreset>();
  /** Where the real cells are, for the `rows` handoff. */
  readonly targetProvider = input<TableTargetProvider>();
  // The static outline is drawn once, from the first options; the element
  // redraws in its shadow root once defined.
  protected readonly initial = first(() => {
    const layout = staticTableLayout(
      this.rows(),
      this.rowHeight(),
      this.columns(),
      this.mark(),
      this.markId(0),
    );
    return { layout, height: layout.rows * layout.rowHeight };
  });
  constructor() {
    super();
    this.connect(registerTableLoader, () => ({
      rows: this.rows(),
      rowHeight: this.rowHeight(),
      columns: this.columns(),
      speed: this.speed(),
      pointerResponse: this.pointerResponse(),
      animations: this.animations(),
      preset: this.preset(),
      targetProvider: this.targetProvider(),
    }));
  }
}
