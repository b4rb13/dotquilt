<script lang="ts">
import type { Animations } from 'dotquilt';
import type { PointerResponse } from 'dotquilt/table';
import {
  type TableLoader as NativeTableLoader,
  registerTableLoader,
  type TableColumn,
  type TablePreset,
  type TableTargetProvider,
} from 'dotquilt/table';
import {
  staticTableLayout,
  tableMarksMarkup,
  wrapperMarkId,
  wrapperPolicy,
  wrapperPolicyAttributes,
  wrapperTableStyles,
} from 'dotquilt/wrapper';
import { untrack } from 'svelte';
import {
  type HostProps,
  type MarkProps,
  sheet,
  useHost,
} from './host.svelte.js';

interface Props extends HostProps<NativeTableLoader>, MarkProps {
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
  /** What each column holds and its share of the width: a list, or `text:2 number date`. */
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
let {
  stylePolicy,
  motion,
  mark,
  rows,
  rowHeight,
  columns,
  speed,
  pointerResponse,
  animations,
  preset,
  targetProvider,
  onHandoffStart,
  onHandoffEnd,
  onHandoffCancel,
  onLoaderError,
  element = $bindable(),
  ...attributes
}: Props = $props();

// The id of the static marks' pattern, the same on server and client.
const uid = $props.id();
// The static outline is drawn once, from the first options; the element
// redraws in its shadow root once defined.
const initial = untrack(() => {
  const layout = staticTableLayout(
    rows,
    rowHeight,
    columns,
    mark,
    wrapperMarkId(uid),
  );
  return {
    policy: wrapperPolicy(stylePolicy),
    layout,
    height: layout.rows * layout.rowHeight,
  };
});
useHost(
  () => element,
  registerTableLoader,
  () => ({
    rows,
    rowHeight,
    columns,
    speed,
    pointerResponse,
    animations,
    preset,
    targetProvider,
    stylePolicy: stylePolicy ?? initial.policy,
    motion,
  }),
  () => ({ onHandoffStart, onHandoffEnd, onHandoffCancel, onLoaderError }),
);
</script>

<dotquilt-table-loader
  bind:this={element}
  {...attributes}
  {...wrapperPolicyAttributes(initial.policy)}
  aria-hidden="true"
  data-dotquilt-surface=""
  motion="paused"
  rows={initial.layout.rows}
  row-height={initial.layout.rowHeight}
  {mark}
  >{@html sheet(wrapperTableStyles(), initial.policy, 'TableLoader')}<span
    data-dotquilt-wrapper-static
    aria-hidden="true"
    ><svg
      data-dotquilt-static=""
      width="100%"
      height={initial.height}
      viewBox={initial.layout.marks ? undefined : `0 0 100 ${initial.height}`}
      preserveAspectRatio={initial.layout.marks ? undefined : 'none'}
      font-size={initial.layout.marks?.pitch}
      fill="none"
      stroke="currentColor"
      opacity="0.25"
      >{#if initial.layout.marks}{@html tableMarksMarkup(
          initial.layout.marks,
        )}{/if}{#each initial.layout.parts as part, index (index)}<path
          {...part}
        />{/each}</svg
    ></span
  ></dotquilt-table-loader
>
