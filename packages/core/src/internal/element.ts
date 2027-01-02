import {
  type Mark,
  type MarkName,
  type Motion,
  marks,
  type StylePolicy,
} from '../types.js';
import { customMark, watchCustomMarks } from './custom-marks.js';
import {
  BaseElement,
  emit,
  installStyles,
  motionRestricted,
  node,
  type RefreshHost,
  styleRefresh,
} from './dom.js';
import { ownAttributes, restoreOwn } from './own-attributes.js';
import type { Preset, PresetKind } from './preset.js';
import { subscribe } from './services.js';
export interface Activity {
  started: number | undefined;
}

import { now, remaining } from './time.js';
import { attributeOf, warn } from './warn.js';

export { now, remaining } from './time.js';

/**
 * Failures while loading, rather than configuration mistakes. They report
 * once per loading cycle (AUDIT.md decision 10); configuration errors report
 * again only after the field held a valid value in between.
 */
const runtimeCodes = new Set([
  'animation-failed',
  'invalid-geometry',
  'missing-placeholder',
  'missing-target',
  'missing-content',
  'missing-mask',
  'focus-fallback-unavailable',
]);
/** Whether `value` names a mark: a built-in one, or one defined with defineMark. */
const isMark = (value: string | null) =>
  marks.includes(value as Mark) || customMark(value) !== undefined;
const codeOf = (key: string) => key.slice(0, key.indexOf(':'));
const fieldOf = (key: string) => key.slice(key.indexOf(':') + 1);

/** What an element keeps while its external shadow stylesheet loads. */
interface Hold {
  link: Element;
  /** Renders the light-DOM static fallback, for elements that project it. */
  slot: HTMLSlotElement | undefined;
  observer: MutationObserver | undefined;
  /** Shadow nodes hidden until the stylesheet applies. */
  hidden: Set<Element>;
  /** Work that would remove the static presentation. */
  deferred: (() => void)[];
  /** The pending frame that checks whether the stylesheet has loaded. */
  frame: number | undefined;
  loaded: (event: Event) => void;
}
export abstract class ManagedElement<
  K extends PresetKind = 'skeleton',
> extends BaseElement {
  static observedAttributes = ['motion', 'mark', ...ownAttributes];
  protected policy: StylePolicy = { mode: 'inline' };
  protected ownActivity: Activity = { started: undefined };
  protected resources: ReturnType<typeof subscribe> | undefined;
  protected deadline: ReturnType<typeof setTimeout> | undefined;
  #queued = false;
  /** Problems reported and not yet cleared, as `code:field`. */
  #issues = new Set<string>();
  /** The attribute value each configuration field had when it was reported. */
  #invalid = new Map<string, string | null>();
  #hold: Hold | undefined;
  #internals: ElementInternals | undefined;
  /** Stops listening for mark definitions; set while connected. */
  #unwatchMarks: (() => void) | undefined;
  // Cached between environment changes so animation frames don't walk ancestors.
  #restricted: boolean | undefined;
  /** Whether what is inside the element shows; most loaders only draw marks. */
  protected readonly showsContent: boolean = false;
  #owner: { value: unknown } | undefined;
  #preset: Preset<K> | undefined;
  protected abstract capturePreset(value: Preset<K>): Preset<K>;
  protected presetChanged(): void {}
  get preset(): Preset<K> | undefined {
    return this.#preset;
  }
  set preset(value: Preset<K> | undefined) {
    try {
      this.#preset =
        value === undefined ? undefined : this.capturePreset(value);
      this.accept('preset');
    } catch {
      this.#preset = undefined;
      this.report('invalid-preset', 'preset');
    }
    this.presetChanged();
    this.#motionChanged();
  }
  get motion(): Motion {
    const value =
      this.getAttribute('motion') ?? this.#preset?.motion ?? 'system';
    return value === 'system' ? 'system' : 'paused';
  }
  set motion(value: Motion | undefined) {
    if (value === undefined) this.removeAttribute('motion');
    else this.setAttribute('motion', String(value));
  }
  /**
   * The shape this loader draws: a built-in mark or the name of a defined
   * one. Styles and painters read the attribute.
   */
  get mark(): MarkName {
    const value = this.getAttribute('mark');
    return isMark(value) ? (value as MarkName) : 'dot';
  }
  set mark(value: MarkName | undefined) {
    if (value === undefined) this.removeAttribute('mark');
    else this.setAttribute('mark', String(value));
  }
  /**
   * The mark changed, or the mark it names was defined: redraw. Loaders that
   * build their marks from the mark, rather than style them, rebuild here.
   */
  protected markChanged(): void {
    this.requestRender();
  }
  /**
   * Adds or removes a custom state, for rules that can't read the DOM.
   * Returns false where the browser has no custom states: the rules then
   * fall back to what they do without one.
   */
  protected toggleState(state: string, on: boolean): boolean {
    if (!on && !this.#internals) return true;
    try {
      this.#internals ??= this.attachInternals();
      if (on) this.#internals.states.add(state);
      else this.#internals.states.delete(state);
      return true;
    } catch {
      return false;
    }
  }
  /** Forgets values cached between environment changes. */
  protected forget(): void {
    this.#restricted = undefined;
    this.#owner = undefined;
  }
  /** The owning region (or other owner), computed once per environment change. */
  protected cachedOwner<T>(compute: () => T): T {
    this.#owner ??= { value: compute() };
    return this.#owner.value as T;
  }
  #motionChanged(): void {
    this.forget();
    this.toggleAttribute(
      'data-dotquilt-paused',
      !this.hasAttribute('motion') && this.#preset?.motion === 'paused',
    );
    this.requestRender();
  }
  get stylePolicy(): StylePolicy {
    return this.policy;
  }
  set stylePolicy(value: StylePolicy) {
    if (this.shadowRoot) {
      try {
        if (JSON.stringify(value) !== JSON.stringify(this.policy))
          this.report('late-style-policy', 'stylePolicy');
      } catch {
        this.report('invalid-style-policy', 'stylePolicy');
      }
      return;
    }
    if (
      !value ||
      !['inline', 'external'].includes(value.mode) ||
      (value.mode === 'external' &&
        (typeof value.href !== 'string' ||
          value.href.length > 2048 ||
          !/^(https?:\/\/|\/[^/]|\.\.?\/)/.test(value.href))) ||
      (value.mode === 'inline' &&
        value.nonce !== undefined &&
        (typeof value.nonce !== 'string' || value.nonce.length > 256))
    ) {
      this.report('invalid-style-policy', 'stylePolicy');
      return;
    }
    this.policy = Object.freeze({ ...value });
    this.accept('stylePolicy');
  }
  /**
   * Attaches the shadow root with this element's styles.
   *
   * An external stylesheet loads asynchronously, and until it applies the
   * shadow tree would render unstyled and shift the layout that the static
   * (server) markup reserved. So until it loads, the element keeps its static
   * presentation instead: it matches `:state(unstyled)`, which the static
   * rules treat like `:not(:defined)`; with `projectFallback` it renders its
   * light-DOM fallback through a leading slot and hides what it adds to its
   * shadow root; motion waits; and `whenStyled` work is deferred. A stylesheet
   * that fails to load leaves the static presentation in place.
   *
   * A loaded stylesheet applies before its `load` event, possibly a frame
   * earlier, and its `display` rules then override `hidden`. So the hold also
   * ends in the first animation frame that finds the stylesheet loaded.
   */
  protected attachStyledShadow(
    css: readonly string[],
    projectFallback: boolean,
  ): ShadowRoot {
    const root = this.attachShadow({ mode: 'open' });
    installStyles(root, css, this.policy);
    const link = root.lastElementChild;
    if (this.policy.mode !== 'external' || !link || Reflect.get(link, 'sheet'))
      return root;
    // Without custom states the static rules cannot follow the element.
    if (!this.toggleState('unstyled', true)) return root;
    const hold: Hold = {
      link,
      slot: undefined,
      observer: undefined,
      hidden: new Set(),
      deferred: [],
      frame: undefined,
      loaded: (event) => {
        if (event.target === link) this.#release();
      },
    };
    if (projectFallback) {
      const slot = node(this.ownerDocument, 'slot');
      root.append(slot);
      const hide = () => {
        for (const child of root.children)
          if (
            child !== link &&
            child !== slot &&
            !child.hasAttribute('hidden')
          ) {
            child.setAttribute('hidden', '');
            hold.hidden.add(child);
          }
      };
      hold.slot = slot;
      hold.observer = new MutationObserver(hide);
      hold.observer.observe(root, { childList: true });
    }
    // Capturing on the root runs before the elements' own load listeners,
    // which measure the styled tree.
    root.addEventListener('load', hold.loaded, true);
    this.#hold = hold;
    this.#watch();
    return root;
  }
  /** Runs `work` once the shadow stylesheet applies (now, if it has). */
  protected whenStyled(work: () => void): void {
    if (this.#hold) this.#hold.deferred.push(work);
    else work();
  }
  /** Checks each frame, while connected, whether the stylesheet has loaded. */
  #watch(): void {
    const hold = this.#hold;
    const win = this.ownerDocument.defaultView;
    if (!hold || !win || hold.frame !== undefined) return;
    hold.frame = win.requestAnimationFrame(() => {
      hold.frame = undefined;
      if (Reflect.get(hold.link, 'sheet')) this.#release();
      else if (this.isConnected) this.#watch();
    });
  }
  #release(): void {
    const hold = this.#hold;
    if (!hold) return;
    this.#hold = undefined;
    this.shadowRoot?.removeEventListener('load', hold.loaded, true);
    if (hold.frame !== undefined)
      this.ownerDocument.defaultView?.cancelAnimationFrame(hold.frame);
    hold.observer?.disconnect();
    hold.slot?.remove();
    for (const child of hold.hidden) child.removeAttribute('hidden');
    this.toggleState('unstyled', false);
    for (const work of hold.deferred) work();
    this.forget();
    this.requestRender();
  }
  connectedCallback(): void {
    // A stylesheet can finish loading while the element is disconnected.
    if (this.#hold && Reflect.get(this.#hold.link, 'sheet')) this.#release();
    else this.#watch();
    const href = this.getAttribute('data-dotquilt-style-href');
    if (!this.shadowRoot && (href !== null || this.nonce))
      this.stylePolicy =
        href !== null
          ? { mode: 'external', href }
          : { mode: 'inline', nonce: this.nonce };
    this.forget();
    this.upgrade();
    // A mark defined after the loader rendered still takes effect.
    this.#unwatchMarks ??= watchCustomMarks((name) => {
      if (name !== this.getAttribute('mark')) return;
      this.accept('mark');
      this.forget();
      this.markChanged();
    });
    this.resources = subscribe({
      host: this,
      changed: () => {
        this.forget();
        this.environmentChanged();
      },
      // The motion window opened before anyone knew where the loader is. Below
      // the fold it waits, so whoever scrolls there still sees it move.
      unseen: () => {
        this.ownActivity.started = undefined;
        this.clearDeadline();
      },
    });
    this.#motionChanged();
    queueMicrotask(() => this.#checkUse());
  }
  protected abstract upgrade(): void;
  /** Habits from other skeleton libraries that would do nothing, in silence. */
  #checkUse(): void {
    // TypingDots does have a `count`.
    for (const name of this.getAttributeNames())
      if (
        /^((is-?)?loading|width|height|size|count)$/.test(name) &&
        !(name in this)
      )
        this.report('unknown-option', name);
    // Content put inside a loader that only draws marks would never show.
    if (this.showsContent) return;
    // Server markup brings its own drawing, which a framework may wrap.
    if (this.querySelector('[data-dotquilt-static]')) return;
    for (const child of this.childNodes)
      if (
        child.nodeType === 1
          ? child.nodeName !== 'STYLE'
          : child.nodeType === 3 && child.nodeValue?.trim()
      ) {
        this.report(
          'ignored-content',
          'children',
          'what is inside this loader never shows',
        );
        return;
      }
  }

  disconnectedCallback(): void {
    this.forget();
    this.#unwatchMarks?.();
    this.#unwatchMarks = undefined;
    this.resources?.release();
    this.resources = undefined;
    this.clearDeadline();
  }
  adoptedCallback(): void {
    if (this.resources) {
      this.disconnectedCallback();
      this.connectedCallback();
    }
  }
  attributeChangedCallback(
    name: string,
    old: string | null,
    value: string | null,
  ): void {
    if (ownAttributes.includes(name)) {
      if (value === null) restoreOwn(this, name);
      return;
    }
    this.forget();
    if (
      name === 'motion' &&
      value !== null &&
      !['system', 'paused'].includes(value)
    )
      this.invalidOption('motion');
    if (name === 'mark' && value !== null && !isMark(value))
      this.invalidOption('mark');
    // A value no check reported is valid (or the default): the field's
    // configuration errors may report again.
    const field = name.replace(/-([a-z])/g, (_, letter: string) =>
      letter.toUpperCase(),
    );
    if (this.#invalid.get(field) !== value) this.accept(field);
    if (name === 'motion') this.#motionChanged();
    else if (name === 'mark' && old !== value) this.markChanged();
    else this.requestRender();
  }
  protected environmentChanged(): void {
    this.requestRender();
  }
  protected clearDeadline(): void {
    clearTimeout(this.deadline);
    this.deadline = undefined;
  }
  /** Starts the motion window, unless it runs, and renders again as it ends. */
  protected arm(activity: Activity): void {
    if (activity.started !== undefined && this.deadline) return;
    this.clearDeadline();
    if (activity.started === undefined) activity.started = now(this);
    this.deadline = setTimeout(
      () => {
        this.deadline = undefined;
        this.requestRender();
      },
      remaining(this, activity),
    );
  }
  /**
   * Whether this element may animate at all: styled, admitted, and not
   * stilled by reduced motion or a pause. A handoff needs only this, so the
   * reveal animates however long the load took.
   */
  protected canAnimate(): boolean {
    // No motion on an unstyled shadow tree.
    if (this.#hold) return false;
    if (!this.resources?.eligible()) return false;
    this.#restricted ??= motionRestricted(this);
    return !this.#restricted;
  }
  /**
   * Whether idle motion may run: it also stops when the loading period's
   * 4-second window is used up, so a long load never loops indefinitely.
   */
  protected allowed(activity: Activity): boolean {
    return this.canAnimate() && remaining(this, activity) > 0;
  }

  /** The property names update() applies; subclasses add their own. */
  protected get optionNames(): readonly string[] {
    return ['motion', 'mark', 'stylePolicy', 'preset'];
  }
  /**
   * Applies the keys of `patch` that are options of this element. Any other
   * key is reported as `unknown-option` instead of being stored as an expando.
   */
  protected applyOptions(patch: object): void {
    const names = this.optionNames;
    for (const [key, value] of Object.entries(patch))
      if (names.includes(key)) Reflect.set(this, key, value);
      else this.report('unknown-option', key);
  }
  /** Reports a value outside an option's allowed set, by its property name. */
  protected invalidOption(attribute: string): void {
    this.report(
      'invalid-option',
      attribute.replace(/-([a-z])/g, (_, letter: string) =>
        letter.toUpperCase(),
      ),
    );
  }
  protected report(code: string, field: string, note?: string): void {
    const key = `${code}:${field}`;
    if (!runtimeCodes.has(code))
      this.#invalid.set(field, this.getAttribute(attributeOf(field)));
    if (this.#issues.has(key)) return;
    this.#issues.add(key);
    warn(this, code, field, note);
    emit(this, 'dotquilt-error', { code, field });
  }
  /** `field` now holds a valid value: its configuration errors may report again. */
  protected accept(field: string): void {
    this.#invalid.delete(field);
    for (const key of this.#issues)
      if (fieldOf(key) === field && !runtimeCodes.has(codeOf(key)))
        this.#issues.delete(key);
  }
  /**
   * A new loading cycle in `owner`: failures while loading may report again,
   * from the owner and from every loader inside it.
   */
  protected static newCycle(owner: Element): void {
    for (const element of [owner, ...owner.querySelectorAll('*')])
      if (#issues in element)
        for (const key of element.#issues)
          if (runtimeCodes.has(codeOf(key))) element.#issues.delete(key);
  }
  protected requestRender(): void {
    if (this.#queued) return;
    this.#queued = true;
    queueMicrotask(() => {
      this.#queued = false;
      if (this.resources) this.render();
    });
  }
  protected abstract render(): void;
}
export function refreshStyles(scope: ParentNode): void {
  const hosts = [
    ...scope.querySelectorAll(
      '[data-dotquilt-surface],dotquilt-region,dotquilt-text-loader',
    ),
  ];
  if (
    'matches' in scope &&
    (scope as Element).matches(
      '[data-dotquilt-surface],dotquilt-region,dotquilt-text-loader',
    )
  )
    hosts.push(scope as Element);
  for (const host of hosts) {
    (host as RefreshHost)[styleRefresh]?.();
    (host as ManagedElement & { refresh(): void }).refresh?.();
  }
}
