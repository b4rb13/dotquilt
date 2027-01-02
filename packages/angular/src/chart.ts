import {
  ChangeDetectionStrategy,
  Component,
  input,
  ViewEncapsulation,
} from '@angular/core';
import type { Animations } from 'dotquilt';
import type { PointerResponse } from 'dotquilt/chart';
import {
  type ChartPreset,
  type ChartVariant,
  type ChartLoader as NativeChartLoader,
  registerChartLoader,
  type TargetProvider,
} from 'dotquilt/chart';
import { drawingTemplate, first, MarkLoader } from './host';
import { chartCss } from './styles.generated';

/** A field of marks that takes the shape of a chart, then hands over to it. */
@Component({
  selector: 'dotquilt-chart-loader',
  template: drawingTemplate,
  styles: [chartCss],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'aria-hidden': 'true',
    'data-dotquilt-surface': '',
    motion: 'paused',
    '[attr.variant]': 'initial().variant',
    '[attr.mark]': 'mark() ?? null',
    '[attr.target]': 'target() ?? null',
    '[attr.bars]': 'bars() ?? null',
    '[attr.nonce]': "policyAttribute('nonce')",
    '[attr.data-dotquilt-style-href]':
      "policyAttribute('data-dotquilt-style-href')",
  },
})
export class ChartLoader extends MarkLoader<NativeChartLoader> {
  /**
   * The kind of chart it stands in for.
   * @default 'line'
   */
  readonly variant = input<ChartVariant>();
  /**
   * How fast the ridge and glow move, up to 4.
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
  readonly animations = input<Animations<'chart'>>();
  /**
   * A named bundle of options from `definePreset()`. Explicit options win over
   * it.
   */
  readonly preset = input<ChartPreset>();
  /**
   * A CSS selector for the line, bars or points in the region's content.
   * Without one, a single line, plain bars or points in SVG are found anyway.
   */
  readonly target = input<string>();
  /**
   * How many bars it draws for `variant="bar"`, or groups of points for
   * `scatter`, from 1 to 40. Give it the number in your chart.
   * @default 10
   */
  readonly bars = input<number>();
  /** Where the real chart is, for the handoff. */
  readonly targetProvider = input<TargetProvider>();
  protected readonly initial = first(() => ({
    variant: this.variant() ?? this.preset()?.variant ?? 'line',
  }));
  constructor() {
    super();
    this.connect(registerChartLoader, () => ({
      variant: this.variant(),
      speed: this.speed(),
      pointerResponse: this.pointerResponse(),
      animations: this.animations(),
      preset: this.preset(),
      targetProvider: this.targetProvider(),
    }));
  }
}
