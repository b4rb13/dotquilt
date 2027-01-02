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
  wrapperStatic,
  wrapperTableStyles,
} from 'dotquilt/wrapper';
import { defineComponent, h, type PropType, useId } from 'vue';
import {
  asAttributes,
  hostProps,
  loaderEmits,
  markProp,
  sheet,
  useHost,
  withProps,
} from './host.js';

/** Rows of marks shaped like your columns. */
export const TableLoader = /* @__PURE__ */ defineComponent({
  name: 'TableLoader',
  inheritAttrs: false,
  props: /* @__PURE__ */ withProps(hostProps, {
    /**
     * The shape of each mark. Dashes suit text lines and table rows; squares
     * stay crisp at small sizes. Or the name of a mark defined with
     * `defineMark` from `dotquilt/marks`.
     * @default 'dot'
     */
    mark: markProp,
    /**
     * How many rows to show, counting the header row if the real table has one.
     * Up to 100, and up to 1,000 cells.
     * @default 5
     */
    rows: Number,
    /**
     * Row height in pixels.
     * @default 32
     */
    rowHeight: Number,
    /** A list, or its short form: `text:2 number date`. */
    columns: [Array, String, Number] as PropType<
      readonly TableColumn[] | string | number
    >,
    /**
     * How fast the glow moves, up to 4.
     * @default 1
     */
    speed: Number,
    /**
     * How the marks answer a mouse or pen: `lift` lights them, `grow` swells
     * them, `part` moves them aside, `gather` draws them in, `ripple` sends
     * rings out and `trail` lights the path.
     * @default 'none'
     */
    pointerResponse: String as PropType<PointerResponse>,
    /**
     * The idle and handoff animations, built-in or from `defineAnimation()`.
     */
    animations: Object as PropType<Animations<'table'>>,
    /**
     * A named bundle of options from `definePreset()`. Explicit options win
     * over it.
     */
    preset: Object as PropType<TablePreset>,
    /** Where the real cells are, for the `rows` handoff. */
    targetProvider: Function as PropType<TableTargetProvider>,
  }),
  emits: loaderEmits,
  setup(props, { attrs, emit, expose }) {
    const policy = wrapperPolicy(props.stylePolicy);
    // The static outline is drawn once, from the first options; the element
    // redraws in its shadow root once defined.
    const layout = staticTableLayout(
      props.rows,
      props.rowHeight,
      props.columns,
      props.mark,
      wrapperMarkId(useId() ?? ''),
    );
    const { marks } = layout;
    const height = layout.rows * layout.rowHeight;
    const host = useHost<NativeTableLoader>(
      registerTableLoader,
      () => ({
        rows: props.rows,
        rowHeight: props.rowHeight,
        columns: props.columns,
        speed: props.speed,
        pointerResponse: props.pointerResponse,
        animations: props.animations,
        preset: props.preset,
        targetProvider: props.targetProvider,
        stylePolicy: props.stylePolicy ?? policy,
        motion: props.motion,
      }),
      emit,
    );
    expose({ element: host });
    return () =>
      h(
        'dotquilt-table-loader',
        {
          ...attrs,
          ...wrapperPolicyAttributes(policy),
          'aria-hidden': 'true',
          'data-dotquilt-surface': '',
          motion: 'paused',
          rows: layout.rows,
          'row-height': layout.rowHeight,
          ...asAttributes({ mark: props.mark }),
          ref: host,
        },
        [
          sheet(wrapperTableStyles(), policy, 'TableLoader'),
          h('span', { [wrapperStatic]: '', 'aria-hidden': 'true' }, [
            h(
              'svg',
              {
                'data-dotquilt-static': '',
                width: '100%',
                height,
                fill: 'none',
                stroke: 'currentColor',
                opacity: 0.25,
                ...(marks
                  ? {
                      'font-size': marks.pitch,
                      innerHTML: tableMarksMarkup(marks),
                    }
                  : {
                      viewBox: `0 0 100 ${height}`,
                      preserveAspectRatio: 'none',
                    }),
              },
              marks
                ? undefined
                : layout.parts.map((part) => h('path', { ...part })),
            ),
          ]),
        ],
      );
  },
});
