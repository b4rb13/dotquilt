<script lang="ts">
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
import { untrack } from 'svelte';
import {
  type HostProps,
  type MarkProps,
  markSheet,
  sheet,
  staticMark,
  surfaceHtml,
  useHost,
} from './host.svelte.js';

interface Props extends HostProps<NativeChartLoader>, MarkProps {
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
   * A CSS selector for the line, bars or points in the region's content.
   * Without one, a single line, plain bars or points in SVG are found anyway.
   */
  target?: string | undefined;
  /**
   * How many bars it draws for `variant="bar"`, or groups of points for
   * `scatter`, from 1 to 40. Give it the number in your chart.
   * @default 10
   */
  bars?: number | undefined;
  /** Where the real chart is, for the handoff. */
  targetProvider?: TargetProvider | undefined;
}
let {
  stylePolicy,
  motion,
  mark,
  variant,
  speed,
  pointerResponse,
  animations,
  preset,
  target,
  bars,
  targetProvider,
  onHandoffStart,
  onHandoffEnd,
  onHandoffCancel,
  onLoaderError,
  element = $bindable(),
  ...attributes
}: Props = $props();
// Pattern ids for a custom mark's static drawing, the same on server and client.
const uid = $props.id();
const drawn = $derived(staticMark(mark, uid));

const initial = untrack(() => ({
  policy: wrapperPolicy(stylePolicy),
  variant: variant ?? preset?.variant ?? 'line',
}));
useHost(
  () => element,
  registerChartLoader,
  () => ({
    variant,
    speed,
    pointerResponse,
    animations,
    preset,
    targetProvider,
    stylePolicy: stylePolicy ?? initial.policy,
    motion,
  }),
  () => ({ onHandoffStart, onHandoffEnd, onHandoffCancel, onLoaderError }),
);
</script>

<dotquilt-chart-loader
  bind:this={element}
  {...attributes}
  {...wrapperPolicyAttributes(initial.policy)}
  aria-hidden="true"
  data-dotquilt-surface=""
  motion="paused"
  variant={initial.variant}
  {mark}
  {target}
  {bars}
  >{@html sheet(wrapperChartStyles(), initial.policy, 'ChartLoader')}{@html markSheet(
    wrapperChartMarkStyles,
    initial.policy,
    'ChartLoader',
    mark,
  )}<span data-dotquilt-wrapper-static aria-hidden="true"
    >{#if drawn}{@html surfaceHtml(drawn)}{:else}<span data-dotquilt-static
      ></span>{/if}</span
  ></dotquilt-chart-loader
>
