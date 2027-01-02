import type {
  HandoffDetail,
  LoaderErrorDetail,
  MarkName,
  StylePolicy,
} from 'dotquilt';
import {
  type WrapperMark,
  wrapperCustomMark,
  wrapperFailure,
  wrapperMarkId,
  wrapperNeedsMarkStyles,
  wrapperPolicyAttributes,
  wrapperStyleSlot,
} from 'dotquilt/wrapper';
import {
  getCurrentInstance,
  h,
  onMounted,
  onUnmounted,
  type PropType,
  type Ref,
  shallowRef,
  useId,
  type VNode,
  watch,
} from 'vue';

/**
 * `delay` holds back a placeholder the browser adds, not one already on the
 * page from the server. The element tells them apart by being defined first.
 * While Vue hydrates, the vnode has its server element already.
 */
export function registerFirst(register: () => void): void {
  if (!getCurrentInstance()?.vnode.el)
    try {
      register();
    } catch {
      /* On a server; and useHost reports a failure once the page has content. */
    }
}

/**
 * Sets these as attributes: clearing the property would set an empty, invalid
 * mark. Vue's `^` says so in the browser. On the server everything is an
 * attribute, and Vue before 3.5.27 wrote the `^` into the HTML.
 */
export function asAttributes(
  values: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  if (typeof document === 'undefined') return values;
  return Object.fromEntries(
    Object.entries(values).map(([name, value]) => [`^${name}`, value]),
  );
}

/** Native events, and the Vue events they become. */
const events = {
  'dotquilt-handoff-start': 'handoffStart',
  'dotquilt-handoff-end': 'handoffEnd',
  'dotquilt-handoff-cancel': 'handoffCancel',
  'dotquilt-error': 'loaderError',
} as const;
/** A component's `emit`, whichever of the events above it declares. */
type Emit = (...args: never[]) => void;

/** Every component's events: `@handoff-start`, `@handoff-end`, … */
export const loaderEmits = {
  handoffStart: (_event: CustomEvent<HandoffDetail>) => true,
  handoffEnd: (_event: CustomEvent<HandoffDetail>) => true,
  handoffCancel: (_event: CustomEvent<HandoffDetail>) => true,
  loaderError: (_event: CustomEvent<LoaderErrorDetail>) => true,
};

/**
 * The `mark` prop: a built-in mark or the name of one defined with
 * `defineMark` from `dotquilt/marks`.
 */
export const markProp = String as PropType<MarkName>;

/**
 * Props every component takes. A named type, so their descriptions reach the
 * published types: TypeScript drops them from an object it copies.
 */
export type HostProps = {
  // Passed on to the element. Only their types are here: with
  // `strictTemplates`, Vue refuses an attribute that isn't declared.
  id: PropType<string>;
  role: PropType<string>;
  'aria-label': PropType<string>;
  'aria-labelledby': PropType<string>;
  'aria-describedby': PropType<string>;
  'aria-hidden': PropType<boolean | 'true' | 'false'>;
  /**
   * How the element adds its styles: inline `<style>` (with an optional CSP
   * nonce) or an external stylesheet. Set it before the element connects; the
   * `nonce` attribute sets it too.
   */
  stylePolicy: PropType<StylePolicy>;
  /**
   * `system` follows the visitor's reduced-motion setting; `paused` stills the
   * marks.
   * @default 'system'
   */
  motion: PropType<'system' | 'paused'>;
};
export const hostProps = {
  stylePolicy: Object as HostProps['stylePolicy'],
  motion: String as HostProps['motion'],
} as HostProps;

/** A component's own props with the shared ones, which keep their own type. */
export const withProps = <Shared extends object, Own extends object>(
  shared: Shared,
  own: Own,
): Shared & Own => ({ ...shared, ...own });

export type Host = HTMLElement & { update(patch: object): void };

/**
 * Registers the element after mount (so it never changes markup Vue is
 * hydrating), then delivers every option through `update()` on mount and on
 * each change. Vue owns the children; the element owns its presentation.
 */
export function useHost<E extends Host>(
  register: () => void,
  patch: () => object,
  emit: Emit,
): Ref<E | undefined> {
  const send = emit as (name: string, event: Event) => void;
  const host = shallowRef<E>();
  let attached: E | undefined;
  const listen = (event: Event) => {
    if (event.target === attached)
      send(events[event.type as keyof typeof events], event);
  };
  const apply = (value: object) => {
    const node = host.value;
    if (!node) return;
    try {
      if (!node.ownerDocument.defaultView?.customElements.get(node.localName))
        for (const [key, option] of Object.entries(value))
          Reflect.set(node, key, option);
      register();
      node.update(value);
    } catch (error) {
      wrapperFailure(node, error);
    }
  };
  onMounted(() => {
    attached = host.value;
    if (!attached) return;
    for (const name of Object.keys(events))
      attached.addEventListener(name, listen);
    apply(patch());
  });
  // Deep, so an array or object changed in place (`columns.push(…)`)
  // reaches the element too.
  watch(patch, apply, { flush: 'post', deep: true });
  // After removal, so the cancellation the element sends as it disconnects
  // still reaches the component.
  onUnmounted(() => {
    for (const name of Object.keys(events))
      attached?.removeEventListener(name, listen);
    attached = undefined;
  });
  return host;
}

/**
 * The light-DOM styles a loader needs before its element is defined. They
 * sit inside the host, so they never shift the page's own `:first-child` or
 * sibling selectors; a `slot` no slot matches keeps them out of the
 * element's content, and a stylesheet applies wherever it is.
 */
export function sheet(
  css: readonly string[],
  policy: StylePolicy,
  family: string,
): VNode {
  if (policy.mode === 'external')
    return h('link', {
      rel: 'stylesheet',
      href: policy.href,
      slot: wrapperStyleSlot,
      'data-dotquilt-wrapper-style': family,
    });
  return h('style', {
    ...wrapperPolicyAttributes(policy),
    slot: wrapperStyleSlot,
    'data-dotquilt-wrapper-style': family,
    innerHTML: css.join('\n'),
  });
}

/** The extra static rules for a square, dash or custom mark, or nothing for dots. */
export function markSheet(
  css: () => readonly string[],
  policy: StylePolicy,
  family: string,
  mark: unknown,
): VNode | null {
  return wrapperNeedsMarkStyles(policy, mark)
    ? sheet(css(), policy, `${family}-marks`)
    : null;
}

/** A custom mark's static drawing, with pattern ids from the component's `useId`. */
export interface StaticMark {
  readonly mark: WrapperMark;
  /** The pattern id of the `index`th surface. */
  id(index: number): string;
}
/**
 * Call in `setup`: resolves, at each render, the custom mark a loader draws
 * before it upgrades, if `mark` names one (dotquilt/marks). Its ids come from
 * `useId`, so server and client markup match.
 */
export function useStaticMark(): (mark: unknown) => StaticMark | undefined {
  const id = useId();
  return (mark) => {
    const custom = wrapperCustomMark(mark);
    return (
      custom && { mark: custom, id: (index) => wrapperMarkId(`${id}-${index}`) }
    );
  };
}

/**
 * The wrapper-owned node holding a loader's static drawing. A custom mark
 * fills the surface with its tiles; otherwise it holds `children`.
 */
export const staticDrawing = (children?: VNode[], drawn?: StaticMark): VNode =>
  h('span', { 'data-dotquilt-wrapper-static': '', 'aria-hidden': 'true' }, [
    drawn
      ? h('span', {
          key: drawn.mark.name,
          'data-dotquilt-static': '',
          'data-mark': drawn.mark.name,
          innerHTML: drawn.mark.tilesMarkup(drawn.id(0)),
        })
      : h('span', { 'data-dotquilt-static': '' }, children),
  ]);

/** A static SkeletonText line's attributes for a custom mark. */
export const lineMark = (drawn: StaticMark | undefined, index: number) =>
  drawn
    ? {
        key: `${index}${drawn.mark.name}`,
        'data-mark': drawn.mark.name,
        'font-size': drawn.mark.pitch,
        innerHTML: drawn.mark.patternMarkup(drawn.id(index)),
      }
    : {};

/** A static TypingDots dot's attributes for a custom mark. */
export const dotMark = (drawn: StaticMark | undefined) =>
  drawn
    ? {
        'data-mark': drawn.mark.name,
        innerHTML: drawn.mark.singleMarkup(),
      }
    : {};
