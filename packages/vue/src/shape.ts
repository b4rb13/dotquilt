import type { Animations, MarkName } from 'dotquilt';
import type { PointerResponse, SkeletonPreset } from 'dotquilt/skeleton';
import { wrapperPolicy, wrapperPolicyAttributes } from 'dotquilt/wrapper';
import { defineComponent, h, type PropType } from 'vue';
import {
  asAttributes,
  type Host,
  type HostProps,
  hostProps,
  loaderEmits,
  markSheet,
  sheet,
  staticDrawing,
  useHost,
  useStaticMark,
} from './host.js';

/** What every skeleton shape takes. Named for the same reason as `HostProps`. */
export type OwnShapeProps = {
  /**
   * The shape of each mark. Dashes suit text lines and table rows; squares
   * stay crisp at small sizes. Or the name of a mark defined with
   * `defineMark` from `dotquilt/marks`.
   * @default 'dot'
   */
  mark: PropType<MarkName>;
  /**
   * How fast the idle motion runs, from above 0 up to 4.
   * @default 1
   */
  speed: NumberConstructor;
  /**
   * How the marks answer a mouse or pen: `lift` lights them, `grow` swells
   * them, `part` moves them aside, `gather` draws them in, `ripple` sends rings
   * out and `trail` lights the path.
   * @default 'none'
   */
  pointerResponse: PropType<PointerResponse>;
  /** The idle and handoff animations, built-in or from `defineAnimation()`. */
  animations: PropType<Animations<'skeleton'>>;
  /**
   * A named bundle of options from `definePreset()`. Explicit options win over
   * it.
   */
  preset: PropType<SkeletonPreset>;
};
export type ShapeProps = HostProps & OwnShapeProps;
export const shapeProps = {
  ...hostProps,
  mark: String as ShapeProps['mark'],
  speed: Number,
  pointerResponse: String as ShapeProps['pointerResponse'],
  animations: Object as ShapeProps['animations'],
  preset: Object as ShapeProps['preset'],
} as ShapeProps;

export function shape<E extends Host>(
  name: string,
  tag: string,
  register: () => void,
  css: () => readonly string[],
  markCss: () => readonly string[],
) {
  return defineComponent({
    name,
    inheritAttrs: false,
    props: shapeProps,
    emits: loaderEmits,
    setup(props, { attrs, emit, expose }) {
      const policy = wrapperPolicy(props.stylePolicy);
      const initial = {
        speed: props.speed ?? props.preset?.speed ?? 1,
        pointerResponse:
          props.pointerResponse ?? props.preset?.pointerResponse ?? 'none',
      };
      const host = useHost<E>(
        register,
        () => ({
          stylePolicy: props.stylePolicy ?? policy,
          animations: props.animations,
          preset: props.preset,
          speed: props.speed,
          pointerResponse: props.pointerResponse,
          motion: props.motion,
        }),
        emit,
      );
      expose({ element: host });
      const staticMark = useStaticMark();
      return () =>
        h(
          tag,
          {
            ...attrs,
            ...wrapperPolicyAttributes(policy),
            'aria-hidden': attrs['aria-hidden'] ?? 'true',
            'data-dotquilt-surface': '',
            motion: 'paused',
            speed: initial.speed,
            'pointer-response': initial.pointerResponse,
            ...asAttributes({ mark: props.mark }),
            ref: host,
          },
          [
            sheet(css(), policy, name),
            markSheet(markCss, policy, name, props.mark),
            staticDrawing(undefined, staticMark(props.mark)),
          ],
        );
    },
  });
}
