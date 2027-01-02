'use client';
import type { Animations, LoadingState, RefreshEffect, Timing } from 'dotquilt';
import type { PointerResponse } from 'dotquilt/text';
import {
  type TextLoader as NativeTextLoader,
  registerTextLoader,
  type TextPreset,
} from 'dotquilt/text';
import { forwardRef, isValidElement, type ReactNode, useState } from 'react';
import { useHost, useRegisterFirst } from './host.js';
import { reactTextMarkStyles, reactTextStyles } from './server.js';
import {
  initialPolicy,
  markSheet,
  policyAttributes,
  sheet,
  useStyleNonce,
  useUpgradeAttributes,
} from './static.js';
import type { HostProps } from './types.js';

/** The plain text of the children, for the placeholder's first shape. */
function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return `${node}`;
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (!isValidElement<{ children?: ReactNode }>(node)) return '';
  return node.type === 'br' ? '\n' : textOf(node.props.children);
}

export interface TextLoaderProps extends HostProps<NativeTextLoader> {
  /** The value: text, which may sit in inline elements such as a link. */
  children?: ReactNode;
  /** The shape the placeholder shows. Defaults to the text itself. */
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
export const TextLoader = /* @__PURE__ */ forwardRef<
  NativeTextLoader,
  TextLoaderProps
>(function TextLoader(
  {
    children,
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
  const [initial] = useState(() => {
    const text = mask ?? textOf(children);
    return {
      policy: initialPolicy(stylePolicy),
      state,
      mask: text.length <= 256 ? text : '',
    };
  });
  useRegisterFirst(registerTextLoader);
  const nonce = useStyleNonce(initial.policy, 'text');
  const upgraded = useUpgradeAttributes([
    'data-custom',
    'data-presentation',
    'data-dotquilt-glyphs',
  ]);
  const contentAttributes = useUpgradeAttributes(['aria-hidden', 'inert'], {
    'aria-hidden': initial.state === 'pending' ? 'true' : null,
    inert: initial.state === 'pending' ? '' : null,
  });
  const host = useHost(
    ref,
    registerTextLoader,
    {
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
    },
    { onHandoffStart, onHandoffEnd, onHandoffCancel, onLoaderError },
  );
  return (
    <>
      {sheet(reactTextStyles, initial.policy, 'text', nonce)}
      {markSheet(
        reactTextMarkStyles,
        initial.policy,
        'text',
        nonce,
        attributes.mark,
      )}
      <dotquilt-text-loader
        {...attributes}
        {...upgraded}
        {...policyAttributes(initial.policy, nonce)}
        role={attributes.role ?? 'group'}
        state={initial.state}
        mask={initial.mask}
        motion="paused"
        ref={host}
      >
        <span
          slot="placeholder"
          data-dotquilt-text-placeholder=""
          aria-hidden
          inert
        >
          {initial.mask}
        </span>
        <span
          data-dotquilt-text-content=""
          {...contentAttributes}
          inert={contentAttributes.inert === '' ? true : undefined}
        >
          {children}
        </span>
      </dotquilt-text-loader>
    </>
  );
});
