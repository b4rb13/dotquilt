<script lang="ts">
import type { Animations } from 'dotquilt';
import type { PointerResponse } from 'dotquilt/skeleton';
import {
  type SkeletonCircle as NativeSkeletonCircle,
  registerSkeletonCircle,
  type SkeletonPreset,
} from 'dotquilt/skeleton';
import {
  wrapperCircleMarkStyles,
  wrapperCircleStyles,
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

interface Props extends HostProps<NativeSkeletonCircle>, MarkProps {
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
}
let {
  stylePolicy,
  motion,
  mark,
  speed,
  pointerResponse,
  animations,
  preset,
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

// The first render's options; from then on everything goes through update().
const initial = untrack(() => ({
  policy: wrapperPolicy(stylePolicy),
  speed: speed ?? preset?.speed ?? 1,
  pointerResponse: pointerResponse ?? preset?.pointerResponse ?? 'none',
}));
useHost(
  () => element,
  registerSkeletonCircle,
  () => ({
    stylePolicy: stylePolicy ?? initial.policy,
    animations,
    preset,
    speed,
    pointerResponse,
    motion,
  }),
  () => ({ onHandoffStart, onHandoffEnd, onHandoffCancel, onLoaderError }),
);
</script>

<dotquilt-skeleton-circle
  bind:this={element}
  aria-hidden="true"
  {...attributes}
  {...wrapperPolicyAttributes(initial.policy)}
  data-dotquilt-surface=""
  motion="paused"
  speed={initial.speed}
  pointer-response={initial.pointerResponse}
  {mark}
  >{@html sheet(wrapperCircleStyles(), initial.policy, 'SkeletonCircle')}{@html markSheet(
    wrapperCircleMarkStyles,
    initial.policy,
    'SkeletonCircle',
    mark,
  )}<span data-dotquilt-wrapper-static aria-hidden="true"
    >{#if drawn}{@html surfaceHtml(drawn)}{:else}<span data-dotquilt-static
      ></span>{/if}</span
  ></dotquilt-skeleton-circle
>
