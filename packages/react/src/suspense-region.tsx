'use client';
import type { LoadingRegion as NativeLoadingRegion } from 'dotquilt/region';
import {
  forwardRef,
  Suspense,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { LoadingRegion, type LoadingRegionProps } from './region.js';
import { suspenseRegionStyles } from './region-styles.js';
import { initialPolicy, sheet, useStyleNonce } from './static.js';

export interface SuspenseRegionProps extends Omit<LoadingRegionProps, 'state'> {
  /**
   * New content is on its way while the old stays, such as the `isPending` of
   * `useTransition`.
   */
  refreshing?: boolean | undefined;
}

/**
 * Beside the content, inside its boundary. React runs layout effects when a
 * boundary shows its content, and cleans them up when it hides it again.
 */
function Shown({ onChange }: { onChange(shown: boolean): void }) {
  useLayoutEffect(() => {
    onChange(true);
    return () => onChange(false);
  }, [onChange]);
  return <template data-dotquilt-shown="" />;
}

/**
 * A LoadingRegion with a Suspense boundary inside: its placeholder shows while
 * anything in it suspends, then hands over to the content.
 */
export const SuspenseRegion = /* @__PURE__ */ forwardRef<
  NativeLoadingRegion,
  SuspenseRegionProps
>(function SuspenseRegion({ children, refreshing, ...props }, ref) {
  const host = useRef<NativeLoadingRegion>(null);
  const [shown, setShown] = useState(false);
  const [policy] = useState(() => initialPolicy(props.stylePolicy));
  const nonce = useStyleNonce(policy, 'suspense');
  useImperativeHandle(ref, () => host.current as NativeLoadingRegion, []);
  useLayoutEffect(() => {
    // Content the server sent before this ran is on screen already. React
    // hydrates it a moment later, and until then it must not be hidden.
    if (host.current?.querySelector(':scope > [data-dotquilt-shown]'))
      setShown(true);
  }, []);
  // The same element while the content is the same. With a new one, React drops
  // the server's HTML of a boundary that still waits to be hydrated.
  const boundary = useMemo(
    () => (
      <Suspense>
        {children}
        <Shown onChange={setShown} />
      </Suspense>
    ),
    [children],
  );
  return (
    <>
      {policy.mode === 'inline' &&
        sheet(suspenseRegionStyles, policy, 'suspense', nonce)}
      <LoadingRegion
        // The element itself may have gone on to `ready` before React hydrates it.
        suppressHydrationWarning
        {...props}
        ref={host}
        state={shown ? (refreshing ? 'refreshing' : 'ready') : 'pending'}
      >
        {boundary}
      </LoadingRegion>
    </>
  );
});
