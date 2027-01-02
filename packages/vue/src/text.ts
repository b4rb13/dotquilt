import type { Animations, LoadingState, RefreshEffect, Timing } from 'dotquilt';
import type { PointerResponse } from 'dotquilt/text';
import {
  type TextLoader as NativeTextLoader,
  registerTextLoader,
  type TextPreset,
} from 'dotquilt/text';
import {
  wrapperPolicy,
  wrapperPolicyAttributes,
  wrapperTextMarkStyles,
  wrapperTextStyles,
} from 'dotquilt/wrapper';
import {
  defineComponent,
  h,
  isVNode,
  type PropType,
  Text,
  type VNode,
} from 'vue';
import {
  asAttributes,
  hostProps,
  loaderEmits,
  markProp,
  markSheet,
  registerFirst,
  sheet,
  useHost,
  withProps,
} from './host.js';

/** The plain text of slot content, for the placeholder's first shape. */
function textOf(nodes: readonly unknown[] | undefined): string {
  let text = '';
  for (const node of nodes ?? []) {
    if (typeof node === 'string' || typeof node === 'number') text += node;
    else if (isVNode(node)) {
      if (node.type === 'br') text += '\n';
      else if (node.type === Text) text += String(node.children ?? '');
      else if (Array.isArray(node.children))
        text += textOf(node.children as VNode[]);
      else if (typeof node.children === 'string') text += node.children;
    }
  }
  return text;
}

/**
 * A value in the making: characters in marks that lock into the real text.
 * The default slot is the value.
 */
export const TextLoader = /* @__PURE__ */ defineComponent({
  name: 'TextLoader',
  inheritAttrs: false,
  props: /* @__PURE__ */ withProps(hostProps, {
    /**
     * The shape of each mark. Dashes suit text lines and table rows; squares
     * stay crisp at small sizes. Or the name of a mark defined with
     * `defineMark` from `dotquilt/marks`.
     * @default 'dot'
     */
    mark: markProp,
    /** The shape the placeholder shows. Defaults to the text itself. */
    mask: String,
    /**
     * Whether the content is loading: `pending` shows the placeholder,
     * `refreshing` keeps the content usable with a quiet cue, `ready` hands
     * over.
     * @default 'ready'
     */
    state: String as PropType<LoadingState>,
    /**
     * Names the current request, so your code can tell a late answer from the
     * latest one. A new name also ends a handoff that is still playing.
     */
    cycle: [String, Number],
    /**
     * Milliseconds to wait before showing the placeholder, so fast loads don't
     * flicker. Up to 10000.
     * @default 0
     */
    delay: Number,
    /**
     * Once a placeholder shows, keep it at least this many milliseconds, so it
     * never flashes. Up to 10000.
     * @default 0
     */
    minDisplay: Number,
    /**
     * What shows when a refresh lands. `changes` draws a short run of marks
     * where a value changed, and the new value comes in as they leave;
     * everything else stays still.
     * @default 'none'
     */
    refreshEffect: String as PropType<RefreshEffect>,
    /**
     * The handoff's length. `{ duration: 0 }` swaps at once, for errors.
     * `easing` changes the curve of chart and custom handoffs; the default one
     * has its own.
     */
    timing: Object as PropType<Timing>,
    /**
     * How fast the characters change, up to 4.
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
    animations: Object as PropType<Animations<'text'>>,
    /**
     * A named bundle of options from `definePreset()`. Explicit options win
     * over it.
     */
    preset: Object as PropType<TextPreset>,
  }),
  emits: loaderEmits,
  setup(props, { attrs, emit, expose, slots }) {
    registerFirst(registerTextLoader);
    const policy = wrapperPolicy(props.stylePolicy);
    const state = props.state ?? 'ready';
    const pending = state === 'pending';
    // Read on the first render, where slots belong.
    let mask: string | undefined;
    const host = useHost<NativeTextLoader>(
      registerTextLoader,
      () => ({
        state: props.state ?? 'ready',
        cycle: props.cycle,
        delay: props.delay,
        minDisplay: props.minDisplay,
        refreshEffect: props.refreshEffect,
        timing: props.timing,
        speed: props.speed,
        pointerResponse: props.pointerResponse,
        animations: props.animations,
        preset: props.preset,
        mask: props.mask,
        motion: props.motion,
        stylePolicy: props.stylePolicy ?? policy,
      }),
      emit,
    );
    expose({ element: host });
    // Host and content attributes are the first render's only: from then on
    // the element owns them.
    return () => {
      const value = slots.default?.();
      if (mask === undefined) {
        const text = props.mask ?? textOf(value);
        mask = text.length <= 256 ? text : '';
      }
      return h(
        'dotquilt-text-loader',
        {
          ...attrs,
          ...wrapperPolicyAttributes(policy),
          role: attrs.role ?? 'group',
          state,
          mask,
          motion: 'paused',
          ...asAttributes({ mark: props.mark }),
          ref: host,
        },
        [
          sheet(wrapperTextStyles(), policy, 'TextLoader'),
          markSheet(wrapperTextMarkStyles, policy, 'TextLoader', props.mark),
          h(
            'span',
            {
              slot: 'placeholder',
              'data-dotquilt-text-placeholder': '',
              'aria-hidden': 'true',
              inert: '',
            },
            mask,
          ),
          h(
            'span',
            {
              'data-dotquilt-text-content': '',
              'aria-hidden': pending ? 'true' : undefined,
              inert: pending ? '' : undefined,
            },
            value,
          ),
        ],
      );
    };
  },
});
