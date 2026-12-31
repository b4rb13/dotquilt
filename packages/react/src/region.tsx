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
import {
  Children,
  forwardRef,
  type ReactNode,
  useState,
  useSyncExternalStore,
} from 'react';
import { useHost } from './host.js';
import { reactRegionStyles } from './region-styles.js';
import {
  initialPolicy,
  policyAttributes,
  sheet,
  useStyleNonce,
} from './static.js';
import type { HostProps } from './types.js';

/** For a store that only says whether this render came from the server. */
const never = () => () => {};
const yes = () => true;
const no = () => false;

export interface LoadingRegionProps
  extends Omit<HostProps<NativeLoadingRegion>, 'mark'> {
  children?: ReactNode;
  placeholder?: ReactNode;
  refreshIndicator?: ReactNode;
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
  // `delay` holds back a placeholder the browser adds, not one already on the
  // page from the server. The element tells them apart by being defined first.
  const served = useSyncExternalStore(never, no, yes);
  if (!served)
    try {
      registerLoadingRegion();
    } catch {
      /* useHost reports it once the content is on the page. */
    }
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
