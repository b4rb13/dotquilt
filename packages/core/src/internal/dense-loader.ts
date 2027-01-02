import type {
  AnimationBinding,
  AnimationSurface,
  Animations,
  Dot,
} from '../animations.js';
import type { LoadingRegion } from '../region.js';
import { definitionOf, validateBindings } from './binding.js';
import {
  chartHandoff,
  type RichParticipant,
  richHandoff,
} from './chart-participant.js';
import { contentBox, surfaceEnvironment } from './content-box.js';
import { coordinatedHandoff } from './coordinated-handoff.js';
import { customMark } from './custom-marks.js';
import { paintSurfaces } from './custom-surface.js';
import {
  installDensePainter,
  invalidateDensePainter,
} from './dense/managed-painter.js';
import {
  ancestors,
  handoffRestricted,
  media,
  upgradeProperties,
} from './dom.js';
import { type Activity, ManagedElement } from './element.js';
import { EventElement } from './event-element.js';
import {
  type HandoffDriver,
  type HandoffSource,
  runHandoff,
} from './handoff.js';
import type { LocalBox } from './local-box.js';
import { dotRadius, markOf } from './marks.js';
import {
  denseParts,
  type Landing,
  morphMarks,
  type Part,
} from './morph-marks.js';
import { setOwn } from './own-attributes.js';
import {
  answerPointer,
  isPointerResponse,
  type PointerResponse,
  pointerResponseOf,
} from './pointer.js';
import type { Runner } from './runner.js';
import { readSurface } from './surface.js';

export type DenseFamily = 'chart' | 'table';
export type { PointerResponse };
export type Bounds = Readonly<{ width: number; height: number }>;
type Input<F extends DenseFamily> = AnimationSurface<F>['input'];
/** Turns the content box into the handoff's target input. */
export type Projector<F extends DenseFamily> = (
  bounds: Bounds,
  report: (code: string) => void,
) => Input<F>;

interface Owner extends HTMLElement {
  activity: Activity;
  state: string;
  presentation: string;
  refresh(): void;
}

const empty: readonly Dot[] = /* @__PURE__ */ Object.freeze([]);

/**
 * Shared behaviour of the dot-field loaders (ChartLoader, TableLoader): one
 * dense painter per element, an idle runner while pending, and a rich
 * handoff whose target geometry comes from the caller's `targetProvider`.
 * Subclasses supply the family-specific pieces through the abstract hooks.
 */
export abstract class DenseLoader<
  F extends DenseFamily,
  Provider extends (bounds: Bounds) => unknown,
> extends EventElement<F> {
  static override observedAttributes = [
    ...ManagedElement.observedAttributes,
    'speed',
    'pointer-response',
  ];

  protected abstract readonly family: F;
  /** Shadow styles for this family. */
  protected abstract readonly styles: readonly string[];
  /** Symbol under which the surface carries the resolved dot appearance. */
  protected abstract readonly appearanceKey: symbol;
  protected abstract readonly emptyInput: Input<F>;
  protected abstract defaultIdle(): AnimationBinding<F, 'idle'>;
  protected abstract defaultHandoff(): AnimationBinding<F, 'handoff'>;
  /** The element that holds the static drawing inside the shadow root. */
  protected abstract createSurface(document: Document): Node;
  /**
   * Captures the options the projection needs when the handoff is requested,
   * so later option changes don't leak into a handoff already in flight.
   */
  protected abstract projector(provider: Provider | undefined): Projector<F>;
  /** What else the painter needs to know, such as how many bars to draw. */
  protected shape(): object | undefined {
    return undefined;
  }
  /** Input used when the handoff has not projected one yet. */
  protected surfaceInput(input: Input<F>, _width: number): Input<F> {
    return input;
  }
  /** Runs once per connection, before the shadow surface is built. */
  protected prepareConnection(): void {}
  /** Runs on each render while the owning region is not pending. */
  protected settled(): void {}

  #bindings: Animations<F> = {};
  #provider: Provider | undefined;
  #runner: Runner | undefined;
  #createRunner: unknown;
  #source: readonly Dot[] = empty;
  #input: Input<F> | undefined;
  #geometry: AnimationSurface<F> | undefined;
  #environment: string | undefined;

  protected override upgrade(): void {
    upgradeProperties(this, [
      'stylePolicy',
      'preset',
      'animations',
      'motion',
      'speed',
      'pointerResponse',
      'targetProvider',
    ]);
  }

  get speed(): number {
    const n = Number(this.getAttribute('speed') ?? this.preset?.speed ?? 1);
    return Number.isFinite(n) && n > 0 ? Math.min(4, n) : 1;
  }
  set speed(value: number | undefined) {
    if (value === undefined) this.removeAttribute('speed');
    else this.setAttribute('speed', String(value));
  }
  get pointerResponse(): PointerResponse {
    return pointerResponseOf(this, this.preset?.pointerResponse);
  }
  set pointerResponse(value: PointerResponse | undefined) {
    if (value === undefined) this.removeAttribute('pointer-response');
    else this.setAttribute('pointer-response', value);
  }
  get animations(): Animations<F> {
    return this.#bindings;
  }
  set animations(value: Animations<F> | undefined) {
    try {
      validateBindings(value, this.family);
      this.#bindings = Object.freeze({ ...value });
      this.#runner?.reset?.();
      this.accept('animations');
    } catch {
      this.#bindings = {};
      this.report('invalid-binding', 'animations');
    }
    this.requestRender();
  }
  get targetProvider(): Provider | undefined {
    return this.#provider;
  }
  set targetProvider(value: Provider | undefined) {
    this.#provider = typeof value === 'function' ? value : undefined;
    if (value !== undefined && !this.#provider)
      this.report('invalid-provider', 'targetProvider');
    else this.accept('targetProvider');
  }
  /** The region this loader is the placeholder of, if any. */
  get owner(): Owner | undefined {
    return this.cachedOwner(() => {
      const owner = ancestors(this).find(
        (e) => e.localName === 'dotquilt-region',
      ) as Owner | undefined;
      if (!owner) return undefined;
      let top: Element = this;
      while (top.parentElement && top.parentElement !== owner)
        top = top.parentElement;
      return top.getAttribute('slot') === 'placeholder' ? owner : undefined;
    });
  }
  get activity(): Activity {
    return this.owner?.activity ?? this.ownActivity;
  }

  protected override get optionNames(): readonly string[] {
    return [
      ...super.optionNames,
      'speed',
      'pointerResponse',
      'animations',
      'targetProvider',
    ];
  }
  protected override presetChanged(): void {
    this.#runner?.reset?.();
  }

  override attributeChangedCallback(
    name: string,
    old: string | null,
    value: string | null,
  ): void {
    if (
      value !== null &&
      ((name === 'pointer-response' && !isPointerResponse(value)) ||
        (name === 'speed' &&
          !(Number.isFinite(Number(value)) && Number(value) > 0)))
    )
      this.invalidOption(name);
    super.attributeChangedCallback(name, old, value);
  }
  /** Another mark has another size and pitch, so the field is rebuilt. */
  protected override markChanged(): void {
    if (this.shadowRoot) this.refresh();
    else super.markChanged();
  }
  override connectedCallback(): void {
    installDensePainter(this);
    this.prepareConnection();
    super.connectedCallback();
    setOwn(this, 'data-dotquilt-surface', '');
    setOwn(this, 'aria-hidden', 'true');
    if (!this.shadowRoot)
      this.attachStyledShadow(this.styles, true).append(
        this.createSurface(this.ownerDocument),
      );
    // Server-rendered fallback markup is replaced by the live surface.
    this.whenStyled(() => {
      for (const child of this.querySelectorAll(
        ':scope > [data-dotquilt-style],:scope > [data-dotquilt-static]',
      ))
        child.remove();
    });
    this.listen(this.shadowRoot, 'load', () => this.refresh(), true);
  }
  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#runner?.dispose();
    this.#provider = undefined;
    answerPointer(this);
    this.clearSurface();
  }

  refresh(): void {
    invalidateDensePainter(this);
    this.#runner?.reset?.();
    this.clearSurface();
    this.resources?.eligible(true);
    this.requestRender();
  }

  [readSurface](_family: F, ids: readonly string[] = []): AnimationSurface<F> {
    if (!this.#geometry) {
      const { width, height } = contentBox(this);
      // Let CSS resolve lengths/calc once per invalidation, never per frame.
      const field = this.shadowRoot?.querySelector('.surface');
      const resolved =
        field && this.ownerDocument.defaultView?.getComputedStyle(field);
      // The tile is the pitch across and down; dashes have different ones.
      const [across = 0, down = across] = (resolved?.backgroundSize ?? '')
        .split(/\s+/)
        .map(parseFloat);
      // A custom mark brings its own pitch, across and down.
      // (markOf reads a custom mark's name as a dot.)
      const mark = markOf(this),
        custom = customMark(this.getAttribute('mark'));
      const pitch = custom?.pitch ?? (across || 6),
        rows = custom?.pitch ?? (down || pitch),
        gap = parseFloat(resolved?.gap ?? ''),
        // Dots take their size from the CSS; squares, dashes and custom marks
        // have their own size, drawn at the default radius.
        size =
          mark === 'dot' && !custom
            ? Math.max(0, pitch - (gap >= 0 ? gap : 4))
            : 2 * dotRadius;
      this.#geometry = Object.freeze({
        family: this.family,
        width,
        height,
        input: this.surfaceInput(this.#input ?? this.emptyInput, width),
        source: this.#source,
        revealTargetIds: Object.freeze([...ids]),
        [this.appearanceKey]: Object.freeze({
          pitch: Math.max(2, Math.min(64, pitch)),
          rows: Math.max(2, Math.min(64, rows)),
          scale: Math.max(0.1, Math.min(8, size / 2)),
          mark,
          custom: custom !== undefined,
          ...this.shape(),
        }),
      }) as AnimationSurface<F>;
    }
    return this.#geometry;
  }

  /** Its marks as last drawn, for the region's morph handoff (morph.ts). */
  [morphMarks](origin: LocalBox): readonly Part[] {
    const marks = this.#runner?.capture?.() ?? empty;
    return denseParts(this, origin, marks, this.landings(marks));
  }
  /** Where a chart's marks land, when it knows where the real chart is. */
  protected landings(_marks: readonly Dot[]): readonly Landing[] | undefined {
    return undefined;
  }
  /** Whether it needs its rich handoff, whatever surrounds it. */
  get [richHandoff](): boolean {
    return !!(
      this.#provider ??
      this.#bindings.handoff ??
      this.preset?.animations?.handoff
    );
  }

  [chartHandoff](
    owner: LoadingRegion,
    participants?: readonly RichParticipant[],
  ): HandoffSource {
    if (participants && participants.length > 1)
      return coordinatedHandoff(
        owner,
        participants.map((child) => child[chartHandoff](owner)),
      );
    answerPointer(this);
    const binding =
      this.#bindings.handoff ??
      this.preset?.animations?.handoff ??
      this.defaultHandoff();
    const project = this.projector(this.#provider),
      easing = owner.timing.easing;
    return {
      binding,
      host: this,
      animation: binding.id,
      prepare: (selected, request) => {
        this.#input = project(Object.freeze(contentBox(this)), request.report);
        this.#source = this.#runner?.capture?.() ?? empty;
        // Release the outgoing painter before admitting the handoff painter.
        // The captured dot snapshot keeps continuity without a double peak.
        this.#runner?.dispose();
        this.#geometry = undefined;
        const captured = selected ?? binding;
        let driver: HandoffDriver;
        try {
          driver = runHandoff(undefined, captured, {
            ...request,
            // The handoff also ends when this loader leaves its region.
            current: () =>
              request.current() && this.isConnected && this.owner === owner,
          });
        } catch (error) {
          this.clearSurface();
          throw error;
        }
        return {
          ...driver,
          restricted: () => handoffRestricted(this),
          draw: (linear, eased) =>
            driver.draw?.(linear, easing === undefined ? linear : eased),
          dispose: () => {
            driver.dispose();
            this.clearSurface();
          },
        };
      },
    };
  }

  protected override environmentChanged(): void {
    const environment = surfaceEnvironment(this);
    if (environment === this.#environment) {
      // Nothing the drawing depends on changed: only re-check eligibility.
      this.resources?.eligible(true);
      this.requestRender();
      return;
    }
    this.#environment = environment;
    this.refresh();
  }

  /** Drops the measured surface and the handoff's projected input. */
  protected clearSurface(): void {
    this.#geometry = undefined;
    this.#source = empty;
    this.#input = undefined;
  }

  #repaint = () => this.requestRender();

  /** The surfaces its stylesheet draws marks in, which show a custom mark too. */
  protected markSurfaces(): Iterable<Element> {
    return [];
  }
  protected override render(): void {
    paintSurfaces(this.markSurfaces(), customMark(this.getAttribute('mark')));
    const owner = this.owner;
    if (owner && owner.presentation !== 'pending') {
      answerPointer(this);
      setOwn(this, 'data-moving', undefined);
      this.#runner?.dispose();
      this.settled();
      return;
    }
    const moving = this.allowed(this.activity);
    if (media(this.ownerDocument.defaultView, '(forced-colors: active)')) {
      this.#runner?.dispose();
      setOwn(this, 'data-moving', undefined);
      answerPointer(this);
      return;
    }
    setOwn(this, 'data-moving', moving ? '' : undefined);
    // The response answers the visitor, not the clock: it goes on for as long
    // as the placeholder shows, after the idle motion has stopped too.
    answerPointer(
      this,
      this.canAnimate() && {
        name: this.pointerResponse,
        target: owner ?? this,
        painted: true,
        render: this.#repaint,
      },
    );
    if (moving) this.arm(this.activity);
    const binding =
      this.#bindings.idle ??
      this.preset?.animations?.idle ??
      this.defaultIdle();
    const createRunner = definitionOf(binding).runner;
    if (this.#runner && this.#createRunner !== createRunner) {
      // A different idle definition may need a different renderer.
      this.#runner.dispose();
      this.#runner = undefined;
    }
    this.#createRunner = createRunner;
    this.#runner ??= createRunner?.(
      this,
      (code) => this.report(code, 'animations'),
      () => this.requestRender(),
    );
    this.#runner?.draw(binding, !moving, this.speed);
  }
}
