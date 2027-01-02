'use client';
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
import { Children, forwardRef, type ReactNode, useState } from 'react';
import { useHost, useRegisterFirst } from './host.js';
import { reactRegionStyles } from './region-styles.js';
import {
  initialPolicy,
  policyAttributes,
  sheet,
  useStyleNonce,
} from './static.js';
import type { HostProps } from './types.js';

export interface LoadingRegionProps
  extends Omit<HostProps<NativeLoadingRegion>, 'mark'> {
  children?: ReactNode;
  placeholder?: ReactNode;
  refreshIndicator?: ReactNode;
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

export const LoadingRegion = /* @__PURE__ */ forwardRef<
  NativeLoadingRegion,
  LoadingRegionProps
>(function LoadingRegion(
  {
    children,
    placeholder,
    refreshIndicator,
    state = 'ready',
    cycle,
    delay,
    minDisplay,
    refreshEffect,
    timing,
    animations,
    preset,
    revealTargets,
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
    state,
  }));
  useRegisterFirst(registerLoadingRegion);
  const nonce = useStyleNonce(initial.policy, 'region');
  const host = useHost(
    ref,
    registerLoadingRegion,
    {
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
    },
    { onHandoffStart, onHandoffEnd, onHandoffCancel, onLoaderError },
  );
  const hasPlaceholder = Children.toArray(placeholder).length > 0;
  const slot = (name: string, content: ReactNode) => (
    <div slot={name} data-dotquilt-react-slot="" aria-hidden inert>
      {content}
    </div>
  );
  return (
    <>
      {sheet(reactRegionStyles, initial.policy, 'region', nonce)}
      <dotquilt-region
        {...attributes}
        {...policyAttributes(initial.policy, nonce)}
        role={attributes.role ?? 'group'}
        state={initial.state}
        data-presentation={initial.state}
        motion="paused"
        ref={host}
        data-dotquilt-react-empty={!hasPlaceholder ? '' : undefined}
      >
        {hasPlaceholder ? slot('placeholder', placeholder) : null}
        {refreshIndicator !== undefined
          ? slot('refresh-indicator', refreshIndicator)
          : null}
        {children}
      </dotquilt-region>
    </>
  );
});

export type {
  DotquiltStyle,
  LoaderEvents,
  LoadingState,
  Motion,
  StylePolicy,
  Timing,
} from './types.js';
