<script lang="ts">
import type { Animations, LoadingState, RefreshEffect, Timing } from 'dotquilt';
import type { PointerResponse } from 'dotquilt/text';
import {
  type TextLoader as NativeTextLoader,
  registerTextLoader,
  type TextPreset,
} from 'dotquilt/text';
import {
  wrapperPolicy,
  wrapperPolicyAttributes,
  wrapperTextMarkStyles,
  wrapperTextStyles,
} from 'dotquilt/wrapper';
import { type Snippet, untrack } from 'svelte';
import {
  type HostProps,
  type MarkProps,
  markSheet,
  registerFirst,
  sheet,
  useHost,
} from './host.svelte.js';

interface Props extends HostProps<NativeTextLoader>, MarkProps {
  /** The value; it can be empty while pending. */
  children?: Snippet | undefined;
  /**
   * The shape the placeholder shows, such as `$00,000`. Pass it for a
   * placeholder in the server HTML: a snippet's text isn't known until it
   * renders.
   */
  mask?: string | undefined;
  /**
   * Whether the content is loading: `pending` shows the placeholder,
   * `refreshing` keeps the content usable with a quiet cue, `ready` hands over.
   * @default 'ready'
   */
  state?: LoadingState | undefined;
  /**
   * Names the current request, so your code can tell a late answer from the
   * latest one. A new name also ends a handoff that is still playing.
   */
  cycle?: string | number | undefined;
  /**
   * Milliseconds to wait before showing the placeholder, so fast loads don't
   * flicker. Up to 10000.
   * @default 0
   */
  delay?: number | undefined;
  /**
   * Once a placeholder shows, keep it at least this many milliseconds, so it
   * never flashes. Up to 10000.
   * @default 0
   */
  minDisplay?: number | undefined;
  /**
   * What shows when a refresh lands. `changes` draws a short run of marks where
   * a value changed, and the new value comes in as they leave; everything else
   * stays still.
   * @default 'none'
   */
  refreshEffect?: RefreshEffect | undefined;
  /**
   * The handoff's length. `{ duration: 0 }` swaps at once, for errors. `easing`
   * changes the curve of chart and custom handoffs; the default one has its
   * own.
   */
  timing?: Timing | undefined;
  /**
   * How fast the characters change, up to 4.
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
  animations?: Animations<'text'> | undefined;
  /**
   * A named bundle of options from `definePreset()`. Explicit options win over
   * it.
   */
  preset?: TextPreset | undefined;
}
let {
  children,
  stylePolicy,
  motion,
  mark,
  mask,
  state = 'ready',
  cycle,
  delay,
  minDisplay,
  refreshEffect,
  timing,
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

const uid = $props.id();
registerFirst(registerTextLoader, uid);

// Host and content attributes are the first render's only: from then on
// the element owns them.
const initial = untrack(() => ({
  policy: wrapperPolicy(stylePolicy),
  state,
  mask: (mask ?? '').length <= 256 ? (mask ?? '') : '',
  pending: state === 'pending',
}));
useHost(
  () => element,
  registerTextLoader,
  () => ({
    state,
    cycle,
    delay,
    minDisplay,
    refreshEffect,
    timing,
    speed,
    pointerResponse,
    animations,
    preset,
    mask,
    motion,
    stylePolicy: stylePolicy ?? initial.policy,
  }),
  () => ({ onHandoffStart, onHandoffEnd, onHandoffCancel, onLoaderError }),
);
</script>

<dotquilt-text-loader
  bind:this={element}
  role="group"
  {...attributes}
  {...wrapperPolicyAttributes(initial.policy)}
  state={initial.state}
  mask={initial.mask}
  motion="paused"
  {mark}
  >{@html sheet(wrapperTextStyles(), initial.policy, 'TextLoader')}{@html markSheet(
    wrapperTextMarkStyles,
    initial.policy,
    'TextLoader',
    mark,
  )}<span
    slot="placeholder"
    data-dotquilt-text-placeholder=""
    aria-hidden="true"
    inert>{initial.mask}</span
  ><span
    data-dotquilt-text-content=""
    aria-hidden={initial.pending ? 'true' : undefined}
    inert={initial.pending}>{@render children?.()}</span
  ></dotquilt-text-loader
>
