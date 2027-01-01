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
  state?: LoadingState | undefined;
  cycle?: string | number | undefined;
  /** Milliseconds to wait before showing the placeholder. */
  delay?: number | undefined;
  /** Milliseconds a placeholder stays once shown. */
  minDisplay?: number | undefined;
  /** `changes` shows which values changed when a refresh lands. */
  refreshEffect?: RefreshEffect | undefined;
  timing?: Timing | undefined;
  animations?: Pick<Animations<'region'>, 'handoff'> | undefined;
  preset?: RegionPreset | undefined;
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
import { sheet, useHost } from './host.svelte.js';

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

// `delay` holds back a placeholder the browser adds, not one already on the
// page from the server. The element tells them apart by being defined first.
// Ids made in the browser are "c1", "c2", …; hydrated ones come from the server.
const uid = $props.id();
if (/^c\d+$/.test(uid))
  try {
    registerLoadingRegion();
  } catch {
    /* useHost reports it once the content is on the page. */
  }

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
