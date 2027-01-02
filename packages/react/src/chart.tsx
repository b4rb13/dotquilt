'use client';
import type { Animations } from 'dotquilt';
import type { PointerResponse } from 'dotquilt/chart';
import {
  type ChartPreset,
  type ChartVariant,
  type ChartLoader as NativeChartLoader,
  registerChartLoader,
  type TargetProvider,
} from 'dotquilt/chart';
import { forwardRef, useState } from 'react';
import { useHost } from './host.js';
import { reactChartMarkStyles, reactChartStyles } from './server.js';
import {
  initialPolicy,
  markSheet,
  policyAttributes,
  sheet,
  surfaceProps,
  useCustomAttribute,
  useStaticMark,
  useStyleNonce,
} from './static.js';
import type { HostProps } from './types.js';

export interface ChartLoaderProps extends HostProps<NativeChartLoader> {
  /**
   * The kind of chart it stands in for.
   * @default 'line'
   */
  variant?: ChartVariant | undefined;
  /**
   * How fast the ridge and glow move, up to 4.
   * @default 1
   */
  speed?: number | undefined;
  /**
   * How the marks answer a mouse or pen: `lift` lights them, `grow` swells
   * them, `part` moves them aside, `gather` draws them in, `ripple` sends rings
   * out and `trail` lights the path.
   * @default 'none'
   */
  pointerResponse?: PointerResponse | undefined;
  /** The idle and handoff animations, built-in or from `defineAnimation()`. */
  animations?: Animations<'chart'> | undefined;
  /**
   * A named bundle of options from `definePreset()`. Explicit options win over
   * it.
   */
  preset?: ChartPreset | undefined;
  /**
   * A CSS selector for the line, bars or points in the region's content, such
   * as `.recharts-line-curve`. Without one, a single line, plain bars or
   * points in SVG are found anyway.
   */
  target?: string | undefined;
  /**
   * How many bars it draws for `variant="bar"`, or groups of points for
   * `scatter`, from 1 to 40. Give it the number in your chart.
   * @default 10
   */
  bars?: number | undefined;
  /**
   * Where the real chart is, for a chart without shapes a `target` can find,
   * such as one on a canvas.
   */
  targetProvider?: TargetProvider | undefined;
}

export const ChartLoader = /* @__PURE__ */ forwardRef<
  NativeChartLoader,
  ChartLoaderProps
>(function ChartLoader(
  {
    variant,
    speed,
    pointerResponse,
    animations,
    preset,
    targetProvider,
    stylePolicy,
    motion,
    onHandoffStart,
    onHandoffEnd,
    onHandoffCancel,
    onLoaderError,
    ...attributes
  },
  ref,
) {
  const [initial] = useState(() => ({
    policy: initialPolicy(stylePolicy),
    variant: variant ?? preset?.variant ?? 'line',
  }));
  const nonce = useStyleNonce(initial.policy, 'chart');
  const drawn = useStaticMark(attributes.mark);
  const upgraded = useCustomAttribute();
  const host = useHost(
    ref,
    registerChartLoader,
    {
      variant,
      speed,
      pointerResponse,
      animations,
      preset,
      targetProvider,
      stylePolicy: stylePolicy ?? initial.policy,
      motion,
    },
    { onHandoffStart, onHandoffEnd, onHandoffCancel, onLoaderError },
  );
  return (
    <>
      {sheet(reactChartStyles, initial.policy, 'chart', nonce)}
      {markSheet(
        reactChartMarkStyles,
        initial.policy,
        'chart',
        nonce,
        attributes.mark,
      )}
      <dotquilt-chart-loader
        {...attributes}
        {...upgraded}
        {...policyAttributes(initial.policy, nonce)}
        aria-hidden
        data-dotquilt-surface=""
        motion="paused"
        variant={initial.variant}
        ref={host}
      >
        <span data-dotquilt-react-static="" aria-hidden>
          <span
            key={drawn?.mark.name}
            data-dotquilt-static=""
            {...surfaceProps(drawn)}
          />
        </span>
      </dotquilt-chart-loader>
    </>
  );
});
