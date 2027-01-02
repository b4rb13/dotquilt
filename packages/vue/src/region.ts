import type {
  Animations,
  LoadingState,
  RefreshEffect,
  RevealTarget,
  Timing,
} from 'dotquilt';
import {
  type LoadingRegion as NativeLoadingRegion,
  type RegionPreset,
  registerLoadingRegion,
} from 'dotquilt/region';
import {
  wrapperEmpty,
  wrapperPolicy,
  wrapperPolicyAttributes,
  wrapperRegionStyles,
  wrapperSlot,
} from 'dotquilt/wrapper';
import {
  defineComponent,
  h,
  type PropType,
  type SlotsType,
  type VNode,
} from 'vue';
import {
  hostProps,
  loaderEmits,
  registerFirst,
  sheet,
  useHost,
  withProps,
} from './host.js';

/**
 * Wraps content that loads: shows the `placeholder` slot while pending,
 * keeps the content inert and hidden from assistive technology, then hands
 * over to it. The default slot is your content; `refresh-indicator` is an
 * optional cue while refreshing.
 */
export const LoadingRegion = /* @__PURE__ */ defineComponent({
  name: 'LoadingRegion',
  inheritAttrs: false,
  props: /* @__PURE__ */ withProps(hostProps, {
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
     * The idle and handoff animations, built-in or from `defineAnimation()`.
     */
    animations: Object as PropType<Pick<Animations<'region'>, 'handoff'>>,
    /**
     * A named bundle of options from `definePreset()`. Explicit options win
     * over it.
     */
    preset: Object as PropType<RegionPreset>,
    /**
     * Parts of the content that settle in turn under a custom handoff, or a
     * TableLoader with a `targetProvider`.
     */
    revealTargets: Array as PropType<readonly RevealTarget[]>,
  }),
  emits: loaderEmits,
  // Lets vue-tsc and the editor catch a misspelt slot name.
  slots: Object as SlotsType<{
    default?: Record<string, never>;
    placeholder?: Record<string, never>;
    'refresh-indicator'?: Record<string, never>;
  }>,
  setup(props, { attrs, emit, expose, slots }) {
    registerFirst(registerLoadingRegion);
    const policy = wrapperPolicy(props.stylePolicy);
    const initialState = props.state ?? 'ready';
    const host = useHost<NativeLoadingRegion>(
      registerLoadingRegion,
      () => ({
        state: props.state ?? 'ready',
        cycle: props.cycle,
        delay: props.delay,
        minDisplay: props.minDisplay,
        refreshEffect: props.refreshEffect,
        timing: props.timing,
        animations: props.animations,
        preset: props.preset,
        revealTargets: props.revealTargets,
        motion: props.motion,
        stylePolicy: props.stylePolicy ?? policy,
      }),
      emit,
    );
    expose({ element: host });
    const slot = (name: string, content: VNode[]) =>
      h(
        'div',
        { slot: name, [wrapperSlot]: '', 'aria-hidden': 'true', inert: '' },
        content,
      );
    return () => {
      const placeholder = slots.placeholder?.() ?? [];
      const refresh = slots['refresh-indicator']?.();
      return h(
        'dotquilt-region',
        {
          ...attrs,
          ...wrapperPolicyAttributes(policy),
          role: attrs.role ?? 'group',
          state: initialState,
          'data-presentation': initialState,
          motion: 'paused',
          [wrapperEmpty]: placeholder.length ? undefined : '',
          ref: host,
        },
        [
          sheet(wrapperRegionStyles, policy, 'LoadingRegion'),
          placeholder.length ? slot('placeholder', placeholder) : null,
          refresh ? slot('refresh-indicator', refresh) : null,
          slots.default?.(),
        ],
      );
    };
  },
});
