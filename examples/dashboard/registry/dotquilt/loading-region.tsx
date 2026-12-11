'use client';

import { LoadingRegion as Region } from '@dotquilt/react';
import { createChange, definePrimitive, dispatch } from '@ui-sdk/core';
import { createParts } from '@ui-sdk/react/primitive';
import type { ComponentProps } from 'react';

type LoadState = 'pending' | 'refreshing' | 'ready';

export type LoadingRegionOptions = {
  state?: LoadState;
  /** Why the load failed, for the agent. */
  error?: string;
  /** Loads the content again. */
  onReload?: () => void;
};

const loadingRegion = definePrimitive({
  name: 'loading-region',
  options: { state: 'string', error: 'string', onReload: 'callback' },
  state: ({ state = 'ready', error }: LoadingRegionOptions) => ({
    state,
    error,
    // What is on screen, and whether the agent should wait for it.
    value: state as LoadState,
    pending: state !== 'ready',
  }),
  sync: ({ state = 'ready', error }) => ({ state, error }),
  api: (context) => {
    const change = createChange(context, () => 'programmatic');
    return {
      reload() {
        if (!context.options().onReload)
          throw new Error("This region can't reload.");
        dispatch(context, 'onReload', undefined, { reason: 'reload' });
      },
      /** The bridge waits while `pending` is true. */
      waitUntilReady() {},
      show(value: LoadState) {
        context.store.set({ pending: value !== 'ready' });
        change('value', value, { reason: 'load' });
      },
    };
  },
  slots: (slot) => ({
    root: slot({
      attrs: (state) => ({ state: state.state }),
      bind: (el, { api }) => {
        const read = () => {
          const now = el.getAttribute('data-presentation') ?? 'ready';
          api.show(now === 'handoff' ? 'ready' : (now as LoadState));
        };
        const observer = new MutationObserver(read);
        observer.observe(el, { attributeFilter: ['data-presentation'] });
        read();
        return () => observer.disconnect();
      },
    }),
  }),
  agent: { actions: ['reload', 'waitUntilReady'] },
});

const { Root } = createParts(loadingRegion, { root: 'div' });

/**
 * A loading region UI SDK's agent bridge can read, so an agent knows the
 * content is loading, waits for it, or reloads it. Name it with `aria-label`.
 * https://dotquilt.dev/docs/guides/ui-sdk/
 */
export function LoadingRegion({
  state,
  error,
  onReload,
  children,
  ...props
}: ComponentProps<typeof Region> & LoadingRegionOptions) {
  return (
    <Root
      state={state}
      error={error}
      onReload={onReload}
      render={<Region {...props} />}
    >
      {children}
    </Root>
  );
}
