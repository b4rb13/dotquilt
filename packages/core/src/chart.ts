import type { Animations, Dot, Rect } from './animations.js';
import { chartStyles } from './chart-styles.js';
import { chartAppearance } from './internal/chart-appearance.js';
import {
  defaultBars,
  defaultMorphWipe,
  defaultRidge,
  defaultScatter,
  landings,
} from './internal/chart-definitions.js';
import { richHandoff } from './internal/chart-participant.js';
import {
  chartProjection,
  emptyChartInput,
} from './internal/chart-projection.js';
import { contentBox } from './internal/content-box.js';
import {
  DenseLoader,
  type PointerResponse,
  type Projector,
} from './internal/dense-loader.js';
import { node, register, upgradeProperties } from './internal/dom.js';
import { drawnTarget } from './internal/drawn-target.js';
import { markOf } from './internal/marks.js';
import type { Landing } from './internal/morph-marks.js';
import type { Preset } from './internal/preset.js';
import { chartPreset } from './internal/preset.js';
import { capturePresetData } from './internal/preset-data.js';
import type { Motion, StylePolicy } from './types.js';

export type { Rect } from './animations.js';

export type ChartVariant = 'line' | 'bar' | 'scatter';
export interface Point {
  readonly x: number;
  readonly y: number;
}
export type ChartInput =
  | Readonly<{ kind: 'line'; points: readonly Point[]; baseline: number }>
  | Readonly<{ kind: 'bar'; bars: readonly Rect[]; baseline: number }>
  | Readonly<{ kind: 'scatter'; points: readonly Point[] }>;
export type TargetGeometry =
  | ChartInput
  | Readonly<{ kind: 'points'; points: readonly Point[] }>
  | Readonly<{ kind: 'rects'; rects: readonly Rect[] }>;
export type TargetProvider = (
  bounds: Readonly<{ width: number; height: number }>,
) => TargetGeometry | null;
export type ChartPreset = import('./internal/preset.js').Preset<'chart'>;

const barCount = (value: string | null): number | undefined => {
  const count = Number(value);
  return Number.isInteger(count) && count > 0 && count <= 40
    ? count
    : undefined;
};

export class ChartLoader extends DenseLoader<'chart', TargetProvider> {
  static override observedAttributes = [
    ...DenseLoader.observedAttributes,
    'variant',
    'target',
    'bars',
  ];
  protected readonly family = 'chart';
  protected readonly styles = chartStyles;
  protected readonly appearanceKey = chartAppearance;
  protected readonly emptyInput = emptyChartInput;
  protected defaultIdle() {
    return this.variant === 'bar'
      ? defaultBars
      : this.variant === 'scatter'
        ? defaultScatter
        : defaultRidge;
  }
  protected defaultHandoff() {
    return defaultMorphWipe;
  }
  /** Its static field shows a custom mark, as it shows dots. */
  protected override markSurfaces(): Iterable<Element> {
    return this.shadowRoot?.querySelectorAll('.surface') ?? [];
  }
  protected override shape() {
    return { columns: this.bars };
  }
  protected createSurface(document: Document): Node {
    return node(document, 'div', {
      class: 'surface',
      part: 'surface',
      'aria-hidden': 'true',
    });
  }
  protected projector(
    provider: TargetProvider | undefined,
  ): Projector<'chart'> {
    const { variant, target, owner } = this;
    const read =
      provider ??
      (owner ? () => drawnTarget(this, owner, target, variant) : undefined);
    return (bounds, report) => {
      const input = chartProjection(
        read,
        bounds,
        variant,
        provider ? report : () => {},
      );
      // A drawn chart in which the selector finds nothing is a mistake; content
      // without a chart, such as an error message, is not.
      if (
        target &&
        !provider &&
        input === emptyChartInput &&
        owner?.querySelector(
          ':is(:scope > :not([slot]), :scope > :not([slot]) *):is(svg,canvas)',
        )
      )
        this.report('missing-target', 'target');
      return input;
    };
  }
  /** Beside other loaders its marks go to the real chart too (morph.ts). */
  override get [richHandoff](): boolean {
    return !!(this.animations.handoff ?? this.preset?.animations?.handoff);
  }
  protected override landings(
    source: readonly Dot[],
  ): readonly Landing[] | undefined {
    const bounds = contentBox(this);
    const input = this.projector(this.targetProvider)(bounds, (code) =>
      this.report(code, 'targetProvider'),
    );
    return input === emptyChartInput
      ? undefined
      : landings({ ...bounds, input, source }, markOf(this) === 'dash');
  }
  protected override upgrade(): void {
    super.upgrade();
    upgradeProperties(this, ['variant', 'target', 'bars']);
  }
  protected override capturePreset(value: Preset<'chart'>): Preset<'chart'> {
    return capturePresetData(value, 'chart', () => chartPreset);
  }
  protected override prepareConnection(): void {
    // Remove static preset decoration before replaying explicit caller properties.
    const marker = 'data-dotquilt-preset-variant';
    const decoration = this.getAttribute(marker);
    if (decoration === null) return;
    if (
      !Object.hasOwn(this, 'variant') &&
      this.getAttribute('variant') === decoration
    )
      this.removeAttribute('variant');
    this.removeAttribute(marker);
  }

  /**
   * The kind of chart it stands in for.
   * @default 'line'
   */
  get variant(): ChartVariant {
    const value = this.getAttribute('variant') ?? this.preset?.variant;
    return value === 'bar' || value === 'scatter' ? value : 'line';
  }
  set variant(value: ChartVariant | undefined) {
    if (value === undefined) this.removeAttribute('variant');
    else this.setAttribute('variant', value);
  }

  /**
   * A CSS selector for the line, bars or points in the region's content, such
   * as `.recharts-line-curve`. Without one, a single line, plain bars or
   * points in SVG are found anyway. A `targetProvider` takes precedence.
   */
  get target(): string | undefined {
    return this.getAttribute('target') || undefined;
  }
  set target(value: string | undefined) {
    if (value === undefined) this.removeAttribute('target');
    else this.setAttribute('target', value);
  }

  /**
   * How many bars it draws for `variant="bar"`, or groups of points for
   * `scatter`, from 1 to 40. Give it the number in your chart.
   * @default 10
   */
  get bars(): number {
    return barCount(this.getAttribute('bars')) ?? 10;
  }
  set bars(value: number | undefined) {
    if (value === undefined) this.removeAttribute('bars');
    else this.setAttribute('bars', String(value));
  }

  override attributeChangedCallback(
    name: string,
    old: string | null,
    value: string | null,
  ): void {
    if (
      name === 'variant' &&
      value !== null &&
      !['line', 'bar', 'scatter'].includes(value)
    )
      this.invalidOption(name);
    if (name === 'bars' && value !== null && !barCount(value))
      this.invalidOption(name);
    super.attributeChangedCallback(name, old, value);
    if (name === 'bars' && old !== value && this.shadowRoot) this.refresh();
  }

  update(
    patch: Readonly<{
      variant?: ChartVariant | undefined;
      speed?: number | undefined;
      pointerResponse?: PointerResponse | undefined;
      animations?: Animations<'chart'> | undefined;
      preset?: ChartPreset | undefined;
      target?: string | undefined;
      bars?: number | undefined;
      targetProvider?: TargetProvider | undefined;
      motion?: Motion | undefined;
      stylePolicy?: StylePolicy | undefined;
    }>,
  ): void {
    this.applyOptions(patch);
  }
  protected override get optionNames(): readonly string[] {
    return [...super.optionNames, 'variant', 'target', 'bars'];
  }
}
export function registerChartLoader(): void {
  register('dotquilt-chart-loader', ChartLoader);
}
export { refreshStyles } from './internal/element.js';
export type { PointerResponse } from './internal/pointer.js';
