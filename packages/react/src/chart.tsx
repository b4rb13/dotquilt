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
  variant?: ChartVariant | undefined;
  speed?: number | undefined;
  pointerResponse?: PointerResponse | undefined;
  animations?: Animations<'chart'> | undefined;
  preset?: ChartPreset | undefined;
  /**
   * A CSS selector for the line, bars or points in the region's content, such
   * as `.recharts-line-curve`, for the handoff.
   */
  target?: string | undefined;
  /** How many bars (or groups of points) it draws, 1 to 40. Match your chart's. */
  bars?: number | undefined;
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
