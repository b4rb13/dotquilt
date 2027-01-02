import type { Animations } from 'dotquilt';
import type { PointerResponse } from 'dotquilt/chart';
import {
  type ChartPreset,
  type ChartVariant,
  type ChartLoader as NativeChartLoader,
  registerChartLoader,
  type TargetProvider,
} from 'dotquilt/chart';
import {
  wrapperChartMarkStyles,
  wrapperChartStyles,
  wrapperPolicy,
  wrapperPolicyAttributes,
} from 'dotquilt/wrapper';
import { defineComponent, h, type PropType } from 'vue';
import {
  asAttributes,
  hostProps,
  loaderEmits,
  markProp,
  markSheet,
  sheet,
  staticDrawing,
  useHost,
  useStaticMark,
  withProps,
} from './host.js';

/** A field of marks that takes the shape of a chart, then hands over to it. */
export const ChartLoader = /* @__PURE__ */ defineComponent({
  name: 'ChartLoader',
  inheritAttrs: false,
  props: /* @__PURE__ */ withProps(hostProps, {
    /**
     * The shape of each mark. Dashes suit text lines and table rows; squares
     * stay crisp at small sizes. Or the name of a mark defined with
     * `defineMark` from `dotquilt/marks`.
     * @default 'dot'
     */
    mark: markProp,
    /**
     * The kind of chart it stands in for.
     * @default 'line'
     */
    variant: String as PropType<ChartVariant>,
    /**
     * How fast the ridge and glow move, up to 4.
     * @default 1
     */
    speed: Number,
    /**
     * How the marks answer a mouse or pen: `lift` lights them, `grow` swells
     * them, `part` moves them aside, `gather` draws them in, `ripple` sends
     * rings out and `trail` lights the path.
     * @default 'none'
     */
    pointerResponse: String as PropType<PointerResponse>,
    /**
     * The idle and handoff animations, built-in or from `defineAnimation()`.
     */
    animations: Object as PropType<Animations<'chart'>>,
    /**
     * A named bundle of options from `definePreset()`. Explicit options win
     * over it.
     */
    preset: Object as PropType<ChartPreset>,
    /**
     * A CSS selector for the line, bars or points in the region's content.
     * Without one, a single line, plain bars or points in SVG are found anyway.
     */
    target: String,
    /**
     * How many bars it draws for `variant="bar"`, or groups of points for
     * `scatter`, from 1 to 40. Give it the number in your chart.
     * @default 10
     */
    bars: Number,
    /**
     * Where the real chart is, for a chart without shapes a `target` can find,
     * such as one on a canvas.
     */
    targetProvider: Function as PropType<TargetProvider>,
  }),
  emits: loaderEmits,
  setup(props, { attrs, emit, expose }) {
    const policy = wrapperPolicy(props.stylePolicy);
    const variant = props.variant ?? props.preset?.variant ?? 'line';
    const host = useHost<NativeChartLoader>(
      registerChartLoader,
      () => ({
        variant: props.variant,
        speed: props.speed,
        pointerResponse: props.pointerResponse,
        animations: props.animations,
        preset: props.preset,
        targetProvider: props.targetProvider,
        stylePolicy: props.stylePolicy ?? policy,
        motion: props.motion,
      }),
      emit,
    );
    expose({ element: host });
    const staticMark = useStaticMark();
    return () =>
      h(
        'dotquilt-chart-loader',
        {
          ...attrs,
          ...wrapperPolicyAttributes(policy),
          'aria-hidden': 'true',
          'data-dotquilt-surface': '',
          motion: 'paused',
          variant,
          ...asAttributes({
            mark: props.mark,
            target: props.target,
            bars: props.bars,
          }),
          ref: host,
        },
        [
          sheet(wrapperChartStyles(), policy, 'ChartLoader'),
          markSheet(wrapperChartMarkStyles, policy, 'ChartLoader', props.mark),
          staticDrawing(undefined, staticMark(props.mark)),
        ],
      );
  },
});
