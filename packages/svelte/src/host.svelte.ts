import type {
  HandoffDetail,
  LoaderErrorDetail,
  MarkName,
  Motion,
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
import { onMount, untrack } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';

/**
 * `delay` holds back a placeholder the browser adds, not one already on the
 * page from the server. The element tells them apart by being defined first.
 * Ids made in the browser are "c1", "c2", …; hydrated ones come from the
 * server.
 */
export function registerFirst(register: () => void, uid: string): void {
  if (/^c\d+$/.test(uid))
    try {
      register();
    } catch {
      /* useHost reports it once the content is on the page. */
    }
}

/** Callbacks for the native events, as in `@dotquilt/react`. */
export interface LoaderEvents {
  onHandoffStart?: ((event: CustomEvent<HandoffDetail>) => void) | undefined;
  onHandoffEnd?: ((event: CustomEvent<HandoffDetail>) => void) | undefined;
  onHandoffCancel?: ((event: CustomEvent<HandoffDetail>) => void) | undefined;
  onLoaderError?: ((event: CustomEvent<LoaderErrorDetail>) => void) | undefined;
}

/** Props every component takes, besides any attribute for the host. */
export interface HostProps<E extends HTMLElement = HTMLElement>
  extends LoaderEvents,
    Omit<HTMLAttributes<E>, 'children'> {
  /**
   * How the element adds its styles: inline `<style>` (with an optional CSP
   * nonce) or an external stylesheet. Set it before the element connects; the
   * `nonce` attribute sets it too.
   */
  stylePolicy?: StylePolicy | undefined;
  /**
   * `system` follows the visitor's reduced-motion setting; `paused` stills the
   * marks.
   * @default 'system'
   */
  motion?: Motion | undefined;
  /** The native element, once mounted (`bind:element`). */
  element?: E | undefined;
}
export interface MarkProps {
  /**
   * The shape of each mark. Dashes suit text lines and table rows; squares stay
   * crisp at small sizes. Or the name of a mark defined with `defineMark` from
   * `dotquilt/marks`.
   * @default 'dot'
   */
  mark?: MarkName | undefined;
}

const names = {
  'dotquilt-handoff-start': 'onHandoffStart',
  'dotquilt-handoff-end': 'onHandoffEnd',
  'dotquilt-handoff-cancel': 'onHandoffCancel',
  'dotquilt-error': 'onLoaderError',
} as const;
type Host = HTMLElement & { update(patch: object): void };

function apply(node: Host, register: () => void, value: object) {
  try {
    if (!node.ownerDocument.defaultView?.customElements.get(node.localName))
      for (const [key, option] of Object.entries(value))
        Reflect.set(node, key, option);
    register();
    node.update(value);
  } catch (error) {
    wrapperFailure(node, error);
  }
}

/** Reads plain objects and arrays a few levels deep, to track them. */
function touch(value: unknown, depth = 0): void {
  if (
    depth > 3 ||
    !value ||
    typeof value !== 'object' ||
    (typeof Node !== 'undefined' && value instanceof Node)
  )
    return;
  for (const item of Object.values(value)) touch(item, depth + 1);
}

/**
 * Registers the element after mount (so it never changes markup Svelte is
 * hydrating), then delivers every option through `update()` on mount and on
 * each change. Svelte owns the children; the element owns its presentation.
 */
export function useHost(
  host: () => HTMLElement | undefined,
  register: () => void,
  patch: () => object,
  events: () => LoaderEvents,
): void {
  // Safari creates its element registry when a script first asks for it. An
  // element Svelte (5.61 and later) copies from a template before that never
  // gets one, and stays undefined once registered. This runs before the
  // component's template is copied.
  globalThis.customElements?.get('dotquilt-region');
  onMount(() => {
    const node = host();
    if (!node) return;
    const listen = (event: Event) => {
      if (event.target !== node) return;
      const callback = events()[names[event.type as keyof typeof names]] as
        | ((event: Event) => void)
        | undefined;
      callback?.(event);
    };
    for (const name of Object.keys(names)) node.addEventListener(name, listen);
    // After removal, so the cancellation the element sends as it
    // disconnects still arrives.
    return () =>
      queueMicrotask(() => {
        for (const name of Object.keys(names))
          node.removeEventListener(name, listen);
      });
  });
  $effect(() => {
    const value = patch();
    const node = host() as Host | undefined;
    // Read the options deeply here, so an array changed in place
    // (`columns.push(…)`) runs this again; then apply them untracked:
    // update() can send events synchronously, and state an event callback
    // reads must not become this effect's dependency.
    touch(value);
    if (node) untrack(() => apply(node, register, value));
  });
}

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c] ?? '&quot;',
  );

/**
 * The light-DOM styles a loader needs before its element is defined, as HTML
 * for `{@html}` inside the host: they never shift the page's own
 * `:first-child` or sibling selectors, a `slot` no slot matches keeps them out
 * of the element's content, and a stylesheet applies wherever it is.
 */
export function sheet(
  css: readonly string[],
  policy: StylePolicy,
  family: string,
): string {
  const tag = `slot="${wrapperStyleSlot}" data-dotquilt-wrapper-style="${family}"`;
  if (policy.mode === 'external')
    return `<link rel="stylesheet" href="${escapeHtml(policy.href)}" ${tag}>`;
  const nonce = wrapperPolicyAttributes(policy).nonce;
  return `<style${nonce === undefined ? '' : ` nonce="${escapeHtml(nonce)}"`} ${tag}>${css.join('\n')}</style>`;
}

/** The extra static rules for a square, dash or custom mark; nothing for dots. */
export function markSheet(
  css: () => readonly string[],
  policy: StylePolicy,
  family: string,
  mark: unknown,
): string {
  return wrapperNeedsMarkStyles(policy, mark)
    ? sheet(css(), policy, `${family}-marks`)
    : '';
}

/** A custom mark's static drawing, with pattern ids from the component's `$props.id()`. */
export interface StaticMark {
  readonly mark: WrapperMark;
  /** The pattern id of the `index`th surface. */
  id(index: number): string;
}
/**
 * The custom mark a loader draws before it upgrades, if `mark` names one
 * (dotquilt/marks). `uid` is the component's `$props.id()`, so server and
 * client markup match.
 */
export function staticMark(mark: unknown, uid: string): StaticMark | undefined {
  const custom = wrapperCustomMark(mark);
  return (
    custom && {
      mark: custom,
      id: (index) => wrapperMarkId(`${uid}-${index}`),
    }
  );
}
/** A static surface holding a custom mark's tiles, as HTML for `{@html}`. */
export function surfaceHtml(drawn: StaticMark): string {
  return `<span data-dotquilt-static data-mark="${drawn.mark.name}">${drawn.mark.tilesMarkup(drawn.id(0))}</span>`;
}
/** SkeletonText's static lines drawing a custom mark, as HTML for `{@html}`. */
export function linesHtml(
  drawn: StaticMark,
  widths: readonly number[],
): string {
  const lines = widths.map(
    (width, index) =>
      `<svg data-dotquilt-static-line="" width="${width * 100}%" height="14" data-mark="${drawn.mark.name}" font-size="${drawn.mark.pitch}">${drawn.mark.patternMarkup(drawn.id(index))}</svg>`,
  );
  return `<span data-dotquilt-static>${lines.join('')}</span>`;
}
/** TypingDots' static dots drawing a custom mark, as HTML for `{@html}`. */
export function dotsHtml(drawn: StaticMark, count: number): string {
  const dot = `<i class="dot" data-mark="${drawn.mark.name}">${drawn.mark.singleMarkup()}</i>`;
  return `<span data-dotquilt-static>${dot.repeat(count)}</span>`;
}
