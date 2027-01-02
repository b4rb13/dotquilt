'use client';
import type { Animations } from 'dotquilt';
import type { PointerResponse, TextFit } from 'dotquilt/skeleton';
import {
  type SkeletonCircle as NativeSkeletonCircle,
  type SkeletonLine as NativeSkeletonLine,
  type SkeletonText as NativeSkeletonText,
  registerSkeletonCircle,
  registerSkeletonLine,
  registerSkeletonText,
  type SkeletonPreset,
} from 'dotquilt/skeleton';
import {
  type ForwardRefExoticComponent,
  forwardRef,
  type RefAttributes,
  useState,
} from 'react';
import { useHost } from './host.js';
import {
  reactCircleMarkStyles,
  reactCircleStyles,
  reactLineMarkStyles,
  reactLineStyles,
  reactTextSkeletonMarkStyles,
  reactTextSkeletonStyles,
} from './server.js';
import {
  initialPolicy,
  lineProps,
  markSheet,
  policyAttributes,
  sheet,
  surfaceProps,
  useStaticMark,
  useStyleNonce,
} from './static.js';
import type { HostProps } from './types.js';

export interface ShapeProps<
  E extends NativeSkeletonLine | NativeSkeletonCircle | NativeSkeletonText,
> extends HostProps<E> {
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
export type SkeletonLineProps = ShapeProps<NativeSkeletonLine>;
export type SkeletonCircleProps = ShapeProps<NativeSkeletonCircle>;
export interface SkeletonTextProps extends ShapeProps<NativeSkeletonText> {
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
  /**
   * Each line's length as a share of the width, from above 0 to 1. The last
   * line is shorter by default.
   */
  widths?: readonly number[] | undefined;
}

function component<
  E extends NativeSkeletonLine | NativeSkeletonCircle | NativeSkeletonText,
>(
  name: string,
  register: () => void,
  css: readonly string[],
  markCss: readonly string[],
  multiline = false,
) {
  return forwardRef<
    E,
    ShapeProps<E> & {
      lines?: number | undefined;
      widths?: readonly number[] | undefined;
    }
  >(function SkeletonShape(
    {
      stylePolicy,
      animations,
      preset,
      speed,
      pointerResponse,
      motion,
      lines = 3,
      widths,
      onHandoffStart,
      onHandoffEnd,
      onHandoffCancel,
      onLoaderError,
      ...attributes
    },
    ref,
  ) {
    const [initial] = useState(() => {
      const count =
        Number.isInteger(lines) && lines > 0 ? Math.min(lines, 50) : 3;
      return {
        policy: initialPolicy(stylePolicy),
        speed: speed ?? preset?.speed ?? 1,
        pointerResponse: pointerResponse ?? preset?.pointerResponse ?? 'none',
        count,
        widths: Array.from({ length: count }, (_, index) => {
          const width = widths?.[index];
          return typeof width === 'number' &&
            Number.isFinite(width) &&
            width > 0 &&
            width <= 1
            ? width
            : count > 1 && index === count - 1
              ? 0.6
              : 1;
        }),
      };
    });
    const nonce = useStyleNonce(initial.policy, name);
    const drawn = useStaticMark(attributes.mark);
    const host = useHost(
      ref,
      register,
      {
        stylePolicy: stylePolicy ?? initial.policy,
        animations,
        preset,
        speed,
        pointerResponse,
        motion,
        ...(multiline ? { lines, widths } : {}),
      },
      { onHandoffStart, onHandoffEnd, onHandoffCancel, onLoaderError },
    );
    const Host = `dotquilt-${name}` as 'dotquilt-skeleton-line';
    return (
      <>
        {sheet(css, initial.policy, name, nonce)}
        {markSheet(markCss, initial.policy, name, nonce, attributes.mark)}
        <Host
          {...attributes}
          {...policyAttributes(initial.policy, nonce)}
          aria-hidden={attributes['aria-hidden'] ?? true}
          data-dotquilt-surface=""
          motion="paused"
          speed={initial.speed}
          pointer-response={initial.pointerResponse}
          {...(multiline ? { lines: initial.count } : {})}
          ref={host}
        >
          <span data-dotquilt-react-static="" aria-hidden>
            {multiline ? (
              <span data-dotquilt-static="">
                {initial.widths.map((width, index) => (
                  <svg
                    // biome-ignore lint/suspicious/noArrayIndexKey: fixed decorative lines that never reorder
                    key={`${index}${drawn?.mark.name ?? ''}`}
                    data-dotquilt-static-line=""
                    width={`${width * 100}%`}
                    height={14}
                    {...lineProps(drawn, index)}
                  />
                ))}
              </span>
            ) : (
              <span
                key={drawn?.mark.name}
                data-dotquilt-static=""
                {...surfaceProps(drawn)}
              />
            )}
          </span>
        </Host>
      </>
    );
  });
}
export const SkeletonLine: ForwardRefExoticComponent<
  SkeletonLineProps & RefAttributes<NativeSkeletonLine>
> = /* @__PURE__ */ component<NativeSkeletonLine>(
  'skeleton-line',
  registerSkeletonLine,
  reactLineStyles,
  reactLineMarkStyles,
);
export const SkeletonCircle: ForwardRefExoticComponent<
  SkeletonCircleProps & RefAttributes<NativeSkeletonCircle>
> = /* @__PURE__ */ component<NativeSkeletonCircle>(
  'skeleton-circle',
  registerSkeletonCircle,
  reactCircleStyles,
  reactCircleMarkStyles,
);
export const SkeletonText: ForwardRefExoticComponent<
  SkeletonTextProps & RefAttributes<NativeSkeletonText>
> = /* @__PURE__ */ component<NativeSkeletonText>(
  'skeleton-text',
  registerSkeletonText,
  reactTextSkeletonStyles,
  reactTextSkeletonMarkStyles,
  true,
);
