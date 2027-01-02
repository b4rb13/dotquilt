import {
  type TypingDots as NativeTypingDots,
  registerTypingDots,
  type TypingPreset,
} from 'dotquilt/typing';
import {
  wrapperPolicy,
  wrapperPolicyAttributes,
  wrapperTypingMarkStyles,
  wrapperTypingStyles,
} from 'dotquilt/wrapper';
import { defineComponent, h, type PropType } from 'vue';
import {
  asAttributes,
  dotMark,
  hostProps,
  loaderEmits,
  markProp,
  markSheet,
  sheet,
  staticDrawing,
  useHost,
  useStaticMark,
  withProps,
} from './host.js';

/** A row of dots in a slow wave, for a reply being written. */
export const TypingDots = /* @__PURE__ */ defineComponent({
  name: 'TypingDots',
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
     * How many dots, up to 8.
     * @default 3
     */
    count: Number,
    /**
     * How fast the wave moves, up to 4.
     * @default 1
     */
    speed: Number,
    /**
     * A named bundle of options from `definePreset()`. Explicit options win
     * over it.
     */
    preset: Object as PropType<TypingPreset>,
  }),
  emits: loaderEmits,
  setup(props, { attrs, emit, expose }) {
    const policy = wrapperPolicy(props.stylePolicy);
    const count = props.count ?? props.preset?.count ?? 3;
    const initial = {
      count: Number.isInteger(count) && count > 0 ? Math.min(count, 8) : 3,
      speed: props.speed ?? props.preset?.speed ?? 1,
    };
    const host = useHost<NativeTypingDots>(
      registerTypingDots,
      () => ({
        count: props.count,
        speed: props.speed,
        preset: props.preset,
        motion: props.motion,
        stylePolicy: props.stylePolicy ?? policy,
      }),
      emit,
    );
    expose({ element: host });
    const staticMark = useStaticMark();
    return () => {
      const drawn = staticMark(props.mark);
      return h(
        'dotquilt-typing-dots',
        {
          ...attrs,
          ...wrapperPolicyAttributes(policy),
          'aria-hidden': attrs['aria-hidden'] ?? 'true',
          'data-dotquilt-surface': '',
          count: initial.count,
          speed: initial.speed,
          motion: 'paused',
          ...asAttributes({ mark: props.mark }),
          ref: host,
        },
        [
          sheet(wrapperTypingStyles(), policy, 'TypingDots'),
          markSheet(wrapperTypingMarkStyles, policy, 'TypingDots', props.mark),
          staticDrawing(
            Array.from({ length: initial.count }, () =>
              h('i', { class: 'dot', ...dotMark(drawn) }),
            ),
          ),
        ],
      );
    };
  },
});
