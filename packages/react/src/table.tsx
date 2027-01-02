'use client';
import type { Animations } from 'dotquilt';
import type { PointerResponse } from 'dotquilt/table';
import {
  type TableLoader as NativeTableLoader,
  registerTableLoader,
  staticTableLayout,
  type TableColumn,
  type TablePreset,
  type TableTargetProvider,
  tableMarksMarkup,
} from 'dotquilt/table';
import { wrapperMarkId } from 'dotquilt/wrapper';
import { forwardRef, useId, useState } from 'react';
import { useHost } from './host.js';
import { reactTableStyles } from './server.js';
import {
  initialPolicy,
  policyAttributes,
  sheet,
  useCustomAttribute,
  useStyleNonce,
} from './static.js';
import type { HostProps } from './types.js';

export interface TableLoaderProps extends HostProps<NativeTableLoader> {
  /**
   * How many rows to show, counting the header row if the real table has one.
   * Up to 100, and up to 1,000 cells.
   * @default 5
   */
  rows?: number | undefined;
  /**
   * Row height in pixels.
   * @default 32
   */
  rowHeight?: number | undefined;
  /** A list, or its short form: `text:2 number date`. */
  columns?: readonly TableColumn[] | string | number | undefined;
  /**
   * How fast the glow moves, up to 4.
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
  animations?: Animations<'table'> | undefined;
  /**
   * A named bundle of options from `definePreset()`. Explicit options win over
   * it.
   */
  preset?: TablePreset | undefined;
  /** Where the real cells are, for the `rows` handoff. */
  targetProvider?: TableTargetProvider | undefined;
}

export const TableLoader = /* @__PURE__ */ forwardRef<
  NativeTableLoader,
  TableLoaderProps
>(function TableLoader(
  {
    rows,
    rowHeight,
    columns,
    speed,
    pointerResponse,
    animations,
    preset,
    targetProvider,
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
  // Capture the inert native layout once; React continues to own its SVG nodes.
  const id = useId();
  const [initial] = useState(() => {
    const policy = initialPolicy(stylePolicy);
    const {
      rows: count,
      rowHeight: height,
      parts,
      marks,
    } = staticTableLayout(
      rows,
      rowHeight,
      columns,
      attributes.mark,
      wrapperMarkId(id),
    );
    const total = count * height;
    return {
      policy,
      rows: count,
      height,
      content: (
        <span data-dotquilt-react-static="" aria-hidden>
          {marks ? (
            <svg
              data-dotquilt-static=""
              width="100%"
              height={total}
              fontSize={marks.pitch}
              fill="none"
              stroke="currentColor"
              opacity={0.25}
              // biome-ignore lint/security/noDangerouslySetInnerHtml: built from checked definitions only
              dangerouslySetInnerHTML={{ __html: tableMarksMarkup(marks) }}
            />
          ) : (
            // biome-ignore lint/a11y/noSvgWithoutTitle: decoration inside an aria-hidden wrapper
            <svg
              data-dotquilt-static=""
              width="100%"
              height={total}
              viewBox={`0 0 100 ${total}`}
              preserveAspectRatio="none"
              fill="none"
              stroke="currentColor"
              opacity={0.25}
            >
              {parts.map((attrs, index) => (
                <path
                  // biome-ignore lint/suspicious/noArrayIndexKey: fixed decorative rules that never reorder
                  key={index}
                  d={attrs.d}
                  strokeWidth={attrs['stroke-width']}
                  strokeDasharray={attrs['stroke-dasharray']}
                  strokeLinecap={attrs['stroke-linecap'] as 'round' | undefined}
                  strokeDashoffset={attrs['stroke-dashoffset']}
                  vectorEffect={attrs['vector-effect']}
                />
              ))}
            </svg>
          )}
        </span>
      ),
    };
  });
  const { policy } = initial;
  const nonce = useStyleNonce(policy, 'table');
  const upgraded = useCustomAttribute();
  const host = useHost(
    ref,
    registerTableLoader,
    {
      rows,
      rowHeight,
      columns,
      speed,
      pointerResponse,
      animations,
      preset,
      targetProvider,
      stylePolicy: stylePolicy ?? policy,
      motion,
    },
    { onHandoffStart, onHandoffEnd, onHandoffCancel, onLoaderError },
  );
  return (
    <>
      {sheet(reactTableStyles, policy, 'table', nonce)}
      <dotquilt-table-loader
        {...attributes}
        {...upgraded}
        {...policyAttributes(policy, nonce)}
        aria-hidden
        data-dotquilt-surface=""
        motion="paused"
        rows={initial.rows}
        row-height={initial.height}
        ref={host}
      >
        {initial.content}
      </dotquilt-table-loader>
    </>
  );
});
