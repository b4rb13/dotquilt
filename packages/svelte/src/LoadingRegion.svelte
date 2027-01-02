<script lang="ts" module>
import type {
  Animations,
  LoadingState,
  RefreshEffect,
  RevealTarget,
  Timing,
} from 'dotquilt';
import {
  type LoadingRegion as NativeLoadingRegion,
  type RegionPreset,
  registerLoadingRegion,
} from 'dotquilt/region';
import type { Snippet } from 'svelte';
import type { HostProps } from './host.svelte.js';

export interface LoadingRegionProps
  extends Omit<HostProps<NativeLoadingRegion>, 'placeholder'> {
  /** Your content. */
  children?: Snippet | undefined;
  /** The loader shown while pending. */
  placeholder?: Snippet | undefined;
  /** Your own cue while refreshing, in place of the row of marks. */
  refreshIndicator?: Snippet | undefined;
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
  /** Milliseconds to wait before showing the placeholder. */
  delay?: number | undefined;
  /** Milliseconds a placeholder stays once shown. */
  minDisplay?: number | undefined;
  /** `changes` shows which values changed when a refresh lands. */
  refreshEffect?: RefreshEffect | undefined;
  /**
   * The handoff's length. `{ duration: 0 }` swaps at once, for errors. `easing`
   * changes the curve of chart and custom handoffs; the default one has its
   * own.
   */
  timing?: Timing | undefined;
  /** The idle and handoff animations, built-in or from `defineAnimation()`. */
  animations?: Pick<Animations<'region'>, 'handoff'> | undefined;
  /**
   * A named bundle of options from `definePreset()`. Explicit options win over
   * it.
   */
  preset?: RegionPreset | undefined;
  /**
   * Parts of the content that settle in turn under a custom handoff, or a
   * TableLoader with a `targetProvider`.
   */
  revealTargets?: readonly RevealTarget[] | undefined;
}
</script>

<script lang="ts">
import {
  wrapperPolicy,
  wrapperPolicyAttributes,
  wrapperRegionStyles,
} from 'dotquilt/wrapper';
import { untrack } from 'svelte';
import { sheet, registerFirst, useHost } from './host.svelte.js';

let {
  children,
  placeholder,
  refreshIndicator,
  stylePolicy,
  motion,
  state = 'ready',
  cycle,
  delay,
  minDisplay,
  refreshEffect,
  timing,
  animations,
  preset,
  revealTargets,
  onHandoffStart,
  onHandoffEnd,
  onHandoffCancel,
  onLoaderError,
  element = $bindable(),
  ...attributes
}: LoadingRegionProps = $props();

const uid = $props.id();
registerFirst(registerLoadingRegion, uid);

const initial = untrack(() => ({
  policy: wrapperPolicy(stylePolicy),
  state,
}));
useHost(
  () => element,
  registerLoadingRegion,
  () => ({
    state,
    cycle,
    delay,
    minDisplay,
    refreshEffect,
    timing,
    animations,
    preset,
    revealTargets,
    motion,
    stylePolicy: stylePolicy ?? initial.policy,
  }),
  () => ({ onHandoffStart, onHandoffEnd, onHandoffCancel, onLoaderError }),
);
</script>

<dotquilt-region
  bind:this={element}
  role="group"
  {...attributes}
  {...wrapperPolicyAttributes(initial.policy)}
  state={initial.state}
  data-presentation={initial.state}
  motion="paused"
  data-dotquilt-wrapper-empty={placeholder ? undefined : ''}
  >{@html sheet(wrapperRegionStyles, initial.policy, 'LoadingRegion')}{#if placeholder}<div
      slot="placeholder"
      data-dotquilt-wrapper-slot=""
      aria-hidden="true"
      inert
    >
      {@render placeholder()}
    </div>{/if}{#if refreshIndicator}<div
      slot="refresh-indicator"
      data-dotquilt-wrapper-slot=""
      aria-hidden="true"
      inert
    >
      {@render refreshIndicator()}
    </div>{/if}{@render children?.()}</dotquilt-region
>
