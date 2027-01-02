import {
  afterRenderEffect,
  CSP_NONCE,
  computed,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  input,
  type OutputEmitterRef,
  output,
  PLATFORM_ID,
  untracked,
} from '@angular/core';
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
  wrapperPolicy,
  wrapperPolicyAttributes,
} from 'dotquilt/wrapper';

const names = {
  'dotquilt-handoff-start': 'handoffStart',
  'dotquilt-handoff-end': 'handoffEnd',
  'dotquilt-handoff-cancel': 'handoffCancel',
  'dotquilt-error': 'loaderError',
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

/**
 * What every component shares: the native element is the component's own
 * host, the style policy, motion, and the four events. Subclasses add their
 * options and call `connect()` from their constructor.
 */
@Directive()
export abstract class Loader<E extends HTMLElement = HTMLElement> {
  /** How the element adds its styles; defaults to the app's `CSP_NONCE`. */
  readonly stylePolicy = input<StylePolicy>();
  /**
   * `system` follows the visitor's reduced-motion setting; `paused` stills the
   * marks.
   * @default 'system'
   */
  readonly motion = input<Motion>();
  /** The handoff from the placeholder to the content begins. */
  readonly handoffStart: OutputEmitterRef<CustomEvent<HandoffDetail>> =
    output();
  /** The handoff finished; `detail.reason` says how. */
  readonly handoffEnd: OutputEmitterRef<CustomEvent<HandoffDetail>> = output();
  /** A newer state or cycle replaced the handoff. */
  readonly handoffCancel: OutputEmitterRef<CustomEvent<HandoffDetail>> =
    output();
  /** An option was invalid or an animation failed. */
  readonly loaderError: OutputEmitterRef<CustomEvent<LoaderErrorDetail>> =
    output();
  /** The native element. */
  readonly element: E = inject<ElementRef<E>>(ElementRef).nativeElement;
  readonly #nonce = inject(CSP_NONCE, { optional: true });
  #policy: StylePolicy | undefined;

  /** The style policy from the first render; the element keeps it. */
  protected policy(): StylePolicy {
    this.#policy ??= wrapperPolicy(
      this.stylePolicy() ??
        (this.#nonce ? { mode: 'inline', nonce: this.#nonce } : undefined),
    );
    return this.#policy;
  }
  /** The host attributes that carry the policy, for host bindings. */
  protected policyAttribute(name: 'nonce' | 'data-dotquilt-style-href') {
    return wrapperPolicyAttributes(this.policy())[name] ?? null;
  }

  /**
   * `delay` holds back a placeholder the browser adds, not one already on the
   * page from the server, which has its children by now. The element tells
   * them apart by whether it is on the page as it is defined, and Angular puts
   * the root component's own elements there before this runs.
   */
  protected registerFirst(register: () => void): void {
    const element: HTMLElement = this.element;
    if (inject(PLATFORM_ID) === 'server' || element.hasChildNodes()) return;
    const { parentNode, nextSibling } = element;
    const move = !customElements.get(element.localName) && parentNode;
    if (move) element.remove();
    try {
      register();
    } catch {
      /* connect() reports it once the content is on the page. */
    }
    customElements.upgrade(element);
    if (move) move.insertBefore(element, nextSibling);
  }
  /**
   * Registers the element in the browser after rendering, then delivers
   * every option through `update()` whenever an input changes. Angular owns
   * the children; the element owns its presentation.
   */
  protected connect(register: () => void, options: () => object): void {
    const host = this.element as unknown as Host;
    let listening = false;
    let destroyed = false;
    const listen = (event: Event) => {
      if (event.target !== host || destroyed) return;
      const name = names[event.type as keyof typeof names];
      (this[name] as OutputEmitterRef<Event>).emit(event);
    };
    inject(DestroyRef).onDestroy(() => {
      destroyed = true;
      for (const name of Object.keys(names))
        host.removeEventListener(name, listen);
    });
    afterRenderEffect({
      write: () => {
        // Read the inputs tracked, so a change runs this again.
        const value = {
          ...options(),
          motion: this.motion(),
          stylePolicy: this.stylePolicy() ?? this.policy(),
        };
        untracked(() => {
          // Listening before the first update(), which can already report
          // an invalid option; and untracked, so signals an output handler
          // reads don't become this effect's dependencies.
          if (!listening) {
            listening = true;
            for (const name of Object.keys(names))
              host.addEventListener(name, listen);
          }
          apply(host, register, value);
        });
      },
    });
  }
}

/** A custom mark's static drawing, with its pattern ids. */
export interface StaticMark {
  readonly mark: WrapperMark;
  /** The pattern id of the `index`th surface. */
  id(index: number): string;
  /** The fill that shows the `index`th surface's pattern. */
  fill(index: number): string;
}

let serial = 0;

/** For loaders that draw marks. */
@Directive()
export abstract class MarkLoader<
  E extends HTMLElement = HTMLElement,
> extends Loader<E> {
  /**
   * The shape of each mark. Dashes suit text lines and table rows; squares stay
   * crisp at small sizes. Or the name of a mark defined with `defineMark` from
   * `dotquilt/marks`.
   * @default 'dot'
   */
  readonly mark = input<MarkName>();
  // Angular has no server-stable id; the server's and the browser's differ,
  // so markup the server rendered never shares a pattern id with markup the
  // browser renders before hydrating it.
  readonly #uid = `${inject(PLATFORM_ID) === 'server' ? 's' : 'b'}${++serial}`;
  /** The pattern id of the `index`th surface. */
  protected markId(index: number): string {
    return wrapperMarkId(`${this.#uid}-${index}`);
  }
  /** The custom mark drawn before the element is defined, if `mark` names one. */
  protected readonly drawn = computed((): StaticMark | undefined => {
    const custom = wrapperCustomMark(this.mark());
    if (!custom) return undefined;
    const id = (index: number) => this.markId(index);
    return { mark: custom, id, fill: (index) => `url(#${id(index)})` };
  });
}

/**
 * A custom mark's tiles, as template nodes: the same nodes `tilesMarkup`
 * writes, since Angular sanitizes inserted SVG. Plain strings, so the
 * compiler can read them: they expect a StaticMark `d` and the surface's
 * index `n` in the template's scope.
 */
export const patternTemplate = `<svg:defs><svg:pattern [attr.id]="d.id(n)" patternUnits="userSpaceOnUse" [attr.width]="d.mark.pitch" [attr.height]="d.mark.pitch"><svg:path [attr.d]="d.mark.path" [attr.fill-rule]="d.mark.fillRule" [attr.transform]="d.mark.tileTransform"></svg:path></svg:pattern></svg:defs><svg:rect width="100%" height="100%" [attr.fill]="d.fill(n)"></svg:rect>`;
/** One custom mark, for a TypingDots dot: expects a StaticMark `d`. */
export const singleTemplate = `<svg:svg data-dotquilt-mark="" aria-hidden="true" [attr.font-size]="d.mark.gap" [attr.width]="d.mark.size" [attr.height]="d.mark.size" [attr.viewBox]="'0 0 ' + d.mark.size + ' ' + d.mark.size"><svg:path [attr.d]="d.mark.path" [attr.fill-rule]="d.mark.fillRule" [attr.transform]="d.mark.singleTransform"></svg:path></svg:svg>`;
/**
 * The static drawing the server renders before the element is defined: an
 * empty surface its styles draw, or a custom mark's tiles.
 */
export const drawingTemplate = `<span data-dotquilt-wrapper-static aria-hidden="true">@if (drawn(); as d) {@let n = 0;<span data-dotquilt-static [attr.data-mark]="d.mark.name"><svg:svg data-dotquilt-mark="" aria-hidden="true" [attr.font-size]="d.mark.pitch">${patternTemplate}</svg:svg></span>} @else {<span data-dotquilt-static></span>}</span>`;

/**
 * Remembers the first value: from then on the element owns its attributes. On
 * the server nothing takes over, and a page can render again before it is sent,
 * with the answer of an `httpResource()`: there the value follows the inputs.
 * Call it in an injection context.
 */
export function first<T>(make: () => T): () => T {
  if (inject(PLATFORM_ID) === 'server') return computed(make);
  let value: { readonly v: T } | undefined;
  return () => {
    value ??= { v: make() };
    return value.v;
  };
}
