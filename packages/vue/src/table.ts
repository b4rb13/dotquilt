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
} from './host.js';

/** Rows of marks shaped like your columns. */
export const TableLoader = /* @__PURE__ */ defineComponent({
  name: 'TableLoader',
  inheritAttrs: false,
  props: {
    ...hostProps,
    mark: markProp,
    rows: Number,
    rowHeight: Number,
    /** A list, or its short form: `text:2 number date`. */
    columns: [Array, String, Number] as PropType<
      readonly TableColumn[] | string | number
    >,
    speed: Number,
    pointerResponse: String as PropType<PointerResponse>,
    animations: Object as PropType<Animations<'table'>>,
    preset: Object as PropType<TablePreset>,
    targetProvider: Function as PropType<TableTargetProvider>,
  },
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
