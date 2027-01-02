<script lang="ts">
import type { Animations } from 'dotquilt';
import type { PointerResponse, TextFit } from 'dotquilt/skeleton';
import {
  type SkeletonText as NativeSkeletonText,
  registerSkeletonText,
  type SkeletonPreset,
} from 'dotquilt/skeleton';
import {
  wrapperPolicy,
  wrapperPolicyAttributes,
  wrapperSkeletonLines,
  wrapperSkeletonTextMarkStyles,
  wrapperSkeletonTextStyles,
} from 'dotquilt/wrapper';
import { untrack } from 'svelte';
import {
  type HostProps,
  linesHtml,
  type MarkProps,
  markSheet,
  sheet,
  staticMark,
  useHost,
} from './host.svelte.js';

interface Props extends HostProps<NativeSkeletonText>, MarkProps {
  /**
   * How fast the idle motion runs, from above 0 up to 4.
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
  animations?: Animations<'skeleton'> | undefined;
  /**
   * A named bundle of options from `definePreset()`. Explicit options win over
   * it.
   */
  preset?: SkeletonPreset | undefined;
  /**
   * How many lines, up to 50.
   * @default 3
   */
  lines?: number | undefined;
  /**
   * `text` makes each line as tall as a line of the text around it, so the
   * placeholder is exactly as tall as that many lines of text. A heading gets
   * more rows of marks than body text.
   * @default 'none'
   */
  fit?: TextFit | undefined;
  /** Each line's length as a share of the width. */
  widths?: readonly number[] | undefined;
}
let {
  stylePolicy,
  motion,
  mark,
  speed,
  pointerResponse,
  animations,
  preset,
  lines,
  fit,
  widths,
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
  speed: speed ?? preset?.speed ?? 1,
  pointerResponse: pointerResponse ?? preset?.pointerResponse ?? 'none',
  ...wrapperSkeletonLines(lines, widths),
}));
useHost(
  () => element,
  registerSkeletonText,
  () => ({
    stylePolicy: stylePolicy ?? initial.policy,
    animations,
    preset,
    speed,
    pointerResponse,
    motion,
    lines,
    widths,
  }),
  () => ({ onHandoffStart, onHandoffEnd, onHandoffCancel, onLoaderError }),
);
</script>

<dotquilt-skeleton-text
  bind:this={element}
  aria-hidden="true"
  {...attributes}
  {...wrapperPolicyAttributes(initial.policy)}
  data-dotquilt-surface=""
  motion="paused"
  speed={initial.speed}
  pointer-response={initial.pointerResponse}
  lines={initial.count}
  {mark}
  {fit}
  >{@html sheet(wrapperSkeletonTextStyles(), initial.policy, 'SkeletonText')}{@html markSheet(
    wrapperSkeletonTextMarkStyles,
    initial.policy,
    'SkeletonText',
    mark,
  )}<span data-dotquilt-wrapper-static aria-hidden="true"
    >{#if drawn}{@html linesHtml(drawn, initial.widths)}{:else}<span
        data-dotquilt-static
        >{#each initial.widths as width, index (index)}<svg
            data-dotquilt-static-line=""
            width="{width * 100}%"
            height="14"
          ></svg>{/each}</span
      >{/if}</span
  ></dotquilt-skeleton-text
>
