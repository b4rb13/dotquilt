import {
  type SkeletonCircle as NativeSkeletonCircle,
  type SkeletonLine as NativeSkeletonLine,
  type SkeletonText as NativeSkeletonText,
  registerSkeletonCircle,
  registerSkeletonLine,
  registerSkeletonText,
  type TextFit,
} from 'dotquilt/skeleton';
import {
  wrapperCircleMarkStyles,
  wrapperCircleStyles,
  wrapperLineMarkStyles,
  wrapperLineStyles,
  wrapperPolicy,
  wrapperPolicyAttributes,
  wrapperSkeletonLines,
  wrapperSkeletonTextMarkStyles,
  wrapperSkeletonTextStyles,
} from 'dotquilt/wrapper';
import { defineComponent, h, type PropType } from 'vue';
import {
  asAttributes,
  lineMark,
  loaderEmits,
  markSheet,
  sheet,
  staticDrawing,
  useHost,
  useStaticMark,
  withProps,
} from './host.js';
import { shape, shapeProps } from './shape.js';

/** One line of text, drawn in marks. */
export const SkeletonLine = /* @__PURE__ */ shape<NativeSkeletonLine>(
  'SkeletonLine',
  'dotquilt-skeleton-line',
  registerSkeletonLine,
  wrapperLineStyles,
  wrapperLineMarkStyles,
);
/** A circle of marks for avatars and icons. */
export const SkeletonCircle = /* @__PURE__ */ shape<NativeSkeletonCircle>(
  'SkeletonCircle',
  'dotquilt-skeleton-circle',
  registerSkeletonCircle,
  wrapperCircleStyles,
  wrapperCircleMarkStyles,
);

/** A paragraph of lines, drawn in marks. */
export const SkeletonText = /* @__PURE__ */ defineComponent({
  name: 'SkeletonText',
  inheritAttrs: false,
  props: /* @__PURE__ */ withProps(shapeProps, {
    /**
     * How many lines, up to 50.
     * @default 3
     */
    lines: Number,
    /**
     * `text` makes each line as tall as a line of the text around it, so the
     * placeholder is exactly as tall as that many lines of text. A heading gets
     * more rows of marks than body text.
     * @default 'none'
     */
    fit: String as PropType<TextFit>,
    /**
     * Each line's length as a share of the width, from above 0 to 1. The last
     * line is shorter by default.
     */
    widths: Array as PropType<readonly number[]>,
  }),
  emits: loaderEmits,
  setup(props, { attrs, emit, expose }) {
    const policy = wrapperPolicy(props.stylePolicy);
    const initial = {
      speed: props.speed ?? props.preset?.speed ?? 1,
      pointerResponse:
        props.pointerResponse ?? props.preset?.pointerResponse ?? 'none',
      ...wrapperSkeletonLines(props.lines, props.widths),
    };
    const host = useHost<NativeSkeletonText>(
      registerSkeletonText,
      () => ({
        stylePolicy: props.stylePolicy ?? policy,
        animations: props.animations,
        preset: props.preset,
        speed: props.speed,
        pointerResponse: props.pointerResponse,
        motion: props.motion,
        lines: props.lines,
        widths: props.widths,
      }),
      emit,
    );
    expose({ element: host });
    const staticMark = useStaticMark();
    return () => {
      const drawn = staticMark(props.mark);
      return h(
        'dotquilt-skeleton-text',
        {
          ...attrs,
          ...wrapperPolicyAttributes(policy),
          'aria-hidden': attrs['aria-hidden'] ?? 'true',
          'data-dotquilt-surface': '',
          motion: 'paused',
          speed: initial.speed,
          'pointer-response': initial.pointerResponse,
          lines: initial.count,
          ...asAttributes({ mark: props.mark, fit: props.fit }),
          ref: host,
        },
        [
          sheet(wrapperSkeletonTextStyles(), policy, 'SkeletonText'),
          markSheet(
            wrapperSkeletonTextMarkStyles,
            policy,
            'SkeletonText',
            props.mark,
          ),
          staticDrawing(
            initial.widths.map((width, index) =>
              h('svg', {
                'data-dotquilt-static-line': '',
                width: `${width * 100}%`,
                height: 14,
                ...lineMark(drawn, index),
              }),
            ),
          ),
        ],
      );
    };
  },
});
