import type {
  AnimationSurface,
  Animations,
  Dot,
  GlyphCell,
} from './animations.js';
import { definitionOf } from './internal/binding.js';
import {
  ancestors,
  media,
  node,
  register,
  upgradeProperties,
} from './internal/dom.js';
import type { HandoffSource } from './internal/handoff.js';
import { documentDots } from './internal/ledger.js';
import { LoadingController } from './internal/loading-controller.js';
import { setOwn } from './internal/own-attributes.js';
import {
  answerPointer,
  isPointerResponse,
  type PointerResponse,
  pointerResponseOf,
} from './internal/pointer.js';
import type { Preset } from './internal/preset.js';
import { textPreset } from './internal/preset.js';
import { capturePresetData } from './internal/preset-data.js';
import type { Runner } from './internal/runner.js';
import { readSurface } from './internal/surface.js';
import {
  defaultTextHandoff as handoff,
  defaultTextIdle as idle,
} from './internal/text-definitions.js';
import {
  isBlock,
  isDirectionMark,
  matrixOf,
  showsUnset,
  standsAlone,
} from './internal/text-glyphs.js';
import { textStyles } from './text-styles.js';

/** A `<br>` in the text. */
const BREAK = '\u2028';

/** The text in the letters the page's `text-transform` shows. */
function asShown({ data, parentElement: parent }: Text): string {
  const how =
    parent?.ownerDocument.defaultView?.getComputedStyle(parent).textTransform;
  const shown =
    how === 'lowercase'
      ? data.toLowerCase()
      : data.replace(
          how === 'uppercase'
            ? /./gs
            : how === 'capitalize'
              ? /(?<![\p{L}\p{N}'’])\p{L}/gu
              : /^$/,
          (letter) => letter.toUpperCase(),
        );
  // Some letters become two, such as ß: then no character has its own box.
  return shown.length === data.length ? shown : data;
}

export type TextPreset = import('./internal/preset.js').Preset<'text'>;
export class TextLoader extends LoadingController<'text'> {
  protected override upgrade(): void {
    super.upgrade();
    upgradeProperties(this, ['speed', 'pointerResponse']);
  }
  protected override capturePreset(value: Preset<'text'>): Preset<'text'> {
    return capturePresetData(value, 'text', () => textPreset);
  }
  static override observedAttributes = [
    ...LoadingController.observedAttributes,
    'mask',
    'speed',
    'pointer-response',
    'class',
  ];
  protected override get family(): 'text' {
    return 'text';
  }
  protected override get styles(): readonly string[] {
    return textStyles;
  }
  protected override handoffSource(): HandoffSource {
    return {
      binding: this.preset?.animations?.handoff ?? handoff,
      host: this,
      animation: 'dotquilt/fade',
    };
  }
  #runner: Runner | undefined;
  #runnerDefinition: unknown;
  #mask: HTMLElement | undefined;
  #surface: AnimationSurface<'text'> | undefined;
  #source: readonly Dot[] = [];
  #nodes: readonly Node[] = [];
  #value = '';
  #geometry: string | undefined;
  #owner: LoadingController | undefined;
  #ownerObserver: MutationObserver | undefined;
  override get activity() {
    return this.#owner?.activity ?? super.activity;
  }
  override get animations(): Animations<'text'> {
    return super.animations;
  }
  override set animations(value: Animations<'text'> | undefined) {
    super.animations = value;
    this.#runner?.reset?.();
  }
  override update(
    patch: Parameters<LoadingController<'text'>['update']>[0] & {
      readonly mask?: string | undefined;
      readonly speed?: number | undefined;
      readonly pointerResponse?: PointerResponse | undefined;
      readonly preset?: TextPreset | undefined;
    },
  ): void {
    super.update(patch);
  }
  protected override get optionNames(): readonly string[] {
    return [...super.optionNames, 'mask', 'speed', 'pointerResponse'];
  }
  /** The shape the placeholder shows. Defaults to the text itself. */
  get mask(): string | undefined {
    return this.getAttribute('mask') ?? undefined;
  }
  set mask(value: string | undefined) {
    if (value === undefined) this.removeAttribute('mask');
    else this.setAttribute('mask', String(value));
  }
  /**
   * How fast the characters change, up to 4.
   * @default 1
   */
  get speed(): number {
    const n = Number(this.getAttribute('speed') ?? this.preset?.speed ?? 1);
    return Number.isFinite(n) && n > 0 ? Math.min(4, n) : 1;
  }
  set speed(value: number | undefined) {
    if (value === undefined) this.removeAttribute('speed');
    else this.setAttribute('speed', String(value));
  }
  /**
   * How the marks answer a mouse or pen: `lift` lights them, `grow` swells
   * them, `part` moves them aside, `gather` draws them in, `ripple` sends rings
   * out and `trail` lights the path.
   * @default 'none'
   */
  get pointerResponse(): PointerResponse {
    return pointerResponseOf(this, this.preset?.pointerResponse);
  }
  set pointerResponse(value: PointerResponse | undefined) {
    if (value === undefined) this.removeAttribute('pointer-response');
    else this.setAttribute('pointer-response', String(value));
  }
  protected override presetChanged(): void {
    this.#runner?.reset?.();
  }
  override connectedCallback(): void {
    upgradeProperties(this, ['mask']);
    super.connectedCallback();
    let placeholder = this.slot === 'placeholder';
    for (const parent of ancestors(this)) {
      if (parent.localName === 'dotquilt-region') {
        if (placeholder) {
          this.#owner = parent as LoadingController;
          this.#ownerObserver = new MutationObserver(() =>
            this.requestRender(),
          );
          this.#ownerObserver.observe(parent, {
            attributes: true,
            attributeFilter: ['data-presentation', 'state', 'cycle'],
          });
        }
        break;
      }
      placeholder ||= parent.slot === 'placeholder';
    }
    // Unstyled, the mask would render as plain text beside the static one.
    this.whenStyled(() => {
      const placeholderLayer = this.shadowRoot?.querySelector('.p');
      if (placeholderLayer && !this.#mask) {
        this.#mask = node(this.ownerDocument, 'span', {
          class: 'mask',
          'aria-hidden': 'true',
        });
        placeholderLayer.append(this.#mask);
        this.#clamp();
        // A surface measured before the mask existed has no mask glyphs, and
        // the geometry may not change again to replace it: measure anew.
        this.#surface = undefined;
      }
    });
    for (const content of this.querySelectorAll(
      ':scope > [data-dotquilt-text-content]',
    )) {
      content.removeAttribute('aria-hidden');
      content.removeAttribute('inert');
    }
    this.listen(this.ownerDocument.fonts, 'loadingdone', this.#fontChanged);
    this.listen(this.ownerDocument.defaultView, 'resize', this.#clamp);
    this.listen(this.shadowRoot, 'load', this.#fontChanged, true);
  }
  override disconnectedCallback(): void {
    this.#stopIdle(true);
    this.#ownerObserver?.disconnect();
    this.#ownerObserver = undefined;
    this.#owner = undefined;
    this.#surface = undefined;
    this.#source = [];
    this.#nodes = [];
    this.#value = '';
    this.#geometry = undefined;
    super.disconnectedCallback();
  }
  protected override environmentChanged(): void {
    // Re-measure glyphs only when the text's size or font actually changed.
    const changed =
      this.#geometry !== undefined && this.#geometry !== this.#geometryKey();
    if (changed) this.#surface = undefined;
    if (changed && this.presentation === 'handoff') super.refresh();
    else super.environmentChanged();
  }
  #geometryKey(): string {
    const win = this.ownerDocument.defaultView;
    const properties = [
      'font',
      'letterSpacing',
      'wordSpacing',
      'lineHeight',
      'direction',
      'writingMode',
      'whiteSpace',
      'textTransform',
      'padding',
      'borderWidth',
    ] as const;
    return JSON.stringify(
      [this, this.shadowRoot?.querySelector('.c')].flatMap((element) => {
        const css = element && win?.getComputedStyle(element);
        const bounds = element?.getBoundingClientRect();
        return [
          // A translated DOMRect can gain float noise in WebKit. Keep the
          // same 1/64px geometry precision as the handoff bounds checks.
          bounds && Math.round(bounds.width * 64) / 64,
          bounds && Math.round(bounds.height * 64) / 64,
          ...properties.map((property) => css?.[property]),
        ];
      }),
    );
  }
  /**
   * How much a transform scales the text on screen, such as a dialog zooming
   * in. Rects include it. The marks are drawn inside it, so theirs must not.
   */
  #scale(): { x: number; y: number } {
    const text = this.shadowRoot?.querySelector('.c');
    const drawn = text?.getBoundingClientRect();
    const own = text && this.ownerDocument.defaultView?.getComputedStyle(text);
    const along = (side: 'width' | 'height') => {
      const ratio = (drawn?.[side] ?? 0) / Number.parseFloat(own?.[side] ?? '');
      // Computed sizes are rounded: a hair off is not a transform.
      return ratio > 0 && Math.abs(ratio - 1) > 0.002 ? ratio : 1;
    };
    return { x: along('width'), y: along('height') };
  }
  // A font or stylesheet finished loading somewhere on the page. Re-measure
  // only if this text's geometry changed, so an unrelated font doesn't end a
  // handoff in flight.
  #fontChanged = () => this.environmentChanged();
  // `line-clamp` counts the lines of the box it is on, and the text is two
  // boxes further in: those take it over. The page can change it at a
  // breakpoint, or with a class, as a "Read more" button does.
  #clamp = (): void => {
    const lines = this.ownerDocument.defaultView
      ?.getComputedStyle(this)
      .getPropertyValue('-webkit-line-clamp');
    const cut = !!lines && lines !== 'none';
    for (const box of this.shadowRoot?.querySelectorAll<HTMLElement>(
      '.c,.mask',
    ) ?? [])
      Object.assign(box.style, {
        display: cut ? '-webkit-box' : '',
        webkitBoxOrient: cut ? 'vertical' : '',
        webkitLineClamp: cut ? lines : '',
        overflow: cut ? 'hidden' : '',
      });
  };
  override attributeChangedCallback(
    name: string,
    old: string | null,
    value: string | null,
  ): void {
    if (name === 'class') {
      // Once for a whole task, so many loaders don't each force a style pass.
      queueMicrotask(this.#clamp);
      return;
    }
    if (old !== value && name === 'mask') this.#surface = undefined;
    if (
      value !== null &&
      (name === 'speed'
        ? !Number.isFinite(+value) || +value <= 0
        : name === 'pointer-response' && !isPointerResponse(value))
    )
      this.invalidOption(name);
    super.attributeChangedCallback(name, old, value);
  }
  override refresh(): void {
    this.#surface = undefined;
    super.refresh();
  }
  protected override contentChanged(): void {
    const [nodes, value, precise] = this.#plain();
    if (
      !precise ||
      value !== this.#value ||
      nodes.length !== this.#nodes.length ||
      nodes.some((node, i) => node !== this.#nodes[i])
    )
      this.refresh();
  }
  protected override settled(): void {
    this.#source = [];
    this.#surface = undefined;
  }
  /**
   * A text, or those an element such as `<strong>` holds. What is hidden, or a
   * box of its own, doesn't read as part of the line.
   */
  #words(node: ChildNode): ChildNode[] {
    return node instanceof Element &&
      node.childNodes.length < 257 &&
      (node.hasAttribute('data-dotquilt-text-content') ||
        (/^(a|abbr|b|code|data|em|kbd|mark|small|span|strong|su[bp]|time)$/.test(
          node.localName,
        ) &&
          /^(inline|contents)$/.test(
            this.ownerDocument.defaultView?.getComputedStyle(node).display ??
              '',
          )))
      ? [...node.childNodes].flatMap((child) => this.#words(child))
      : [node];
  }
  #plain(): [nodes: Text[], value: string, precise: boolean] {
    const nodes: Text[] = [];
    if (this.childNodes.length > 258) return [nodes, '', false];
    let value = '',
      precise = true;
    for (const child of this.childNodes) {
      // The static stylesheet stays until the shadow stylesheet applies.
      if (
        child instanceof Element &&
        (child.hasAttribute('slot') ||
          child.hasAttribute('data-dotquilt-style'))
      )
        continue;
      for (const content of this.#words(child)) {
        if (content.nodeType !== 3) {
          if (content.nodeName === 'BR') {
            // Some breaks show on wide screens only.
            if (
              this.ownerDocument.defaultView?.getComputedStyle(
                content as Element,
              ).display !== 'none'
            )
              value += BREAK;
          } else if (content.nodeType !== 8) {
            precise = false;
            // The plain grid is as long as all of the text.
            value = (value + content.textContent).slice(0, 256);
          }
          continue;
        }
        const text = content as Text;
        if (value.length + text.length > 256) {
          precise = false;
          continue;
        }
        nodes.push(text);
        value += text.data;
      }
    }
    // Line breaks around the value in the HTML: the browser collapses them,
    // unless the page's CSS keeps them.
    if (
      /[\t\n\r]/.test(value) &&
      /^(normal|nowrap)$/.test(
        this.ownerDocument.defaultView?.getComputedStyle(this).whiteSpace ?? '',
      )
    )
      value = value
        .replace(/[ \t\n\r]+/g, ' ')
        .replace(/ ?\u2028 ?/g, BREAK)
        .trim();
    return [nodes, value, precise];
  }
  [readSurface](
    _family: 'text',
    ids: readonly string[] = [],
  ): AnimationSurface<'text'> {
    if (this.#surface) return this.#surface;
    this.#geometry = this.#geometryKey();
    const [nodes, value, plain] = this.#plain();
    this.#nodes = nodes;
    this.#value = value;
    const mask = this.mask ?? value;
    const displayMask = mask.length <= 256 ? mask.replaceAll(BREAK, '\n') : '';
    if (this.#mask && this.#mask.textContent !== displayMask) {
      this.#mask.textContent = displayMask;
      // One element for the whole mask, so a break is a character in it.
      this.#mask.style.setProperty(
        'white-space-collapse',
        displayMask.includes('\n') ? 'preserve-breaks' : '',
      );
      // A number holds its width, like the text it becomes. Anything that
      // could wrap, such as words or Japanese, may still shrink.
      (this.#mask.parentElement as HTMLElement).style.minWidth =
        /^[\p{N}\p{P}\p{S}a-z\u00a0\u202f]+$/iu.test(displayMask) ? 'auto' : '';
    }
    this.#clamp();
    const clips =
      this.ownerDocument.defaultView?.getComputedStyle(this).overflowX !==
      'visible';
    let rect = this.getBoundingClientRect();
    let scale = this.#scale();
    const measure = (texts: readonly Text[]): readonly GlyphCell[] => {
      const boxes: {
        character: string;
        x: number;
        y: number;
        width: number;
        height: number;
      }[] = [];
      const range = this.ownerDocument.createRange();
      for (const text of texts) {
        const shown = asShown(text);
        for (let i = 0; i < text.length; i++) {
          if (isDirectionMark(text.data[i] ?? '')) continue;
          range.setStart(text, i);
          range.setEnd(text, i + 1);
          // Where a word is hyphenated, a letter has a rect on each line. A
          // vowel sign may have no width, but it does have a place.
          const [first = new DOMRect(), ...more] = range.getClientRects();
          const b = more.reduce((a, b) => (b.width > a.width ? b : a), first);
          const character = (shown[i] ?? '').replace(/[\t\n\r]/, ' ');
          // Collapsed: it takes no room.
          if (character === ' ' && !b.width) continue;
          // A word no letter of which can be drawn is one block.
          const joins =
            i > 0 &&
            [character, shown[i - 1] ?? ''].every(
              (one) => isBlock(one) && !standsAlone(one),
            );
          const last = joins ? boxes.at(-1) : undefined;
          const x = (b.x - rect.x) / scale.x;
          const width = b.width / scale.x;
          if (last && Math.abs(x - last.x) < last.width + width + 1) {
            const end = Math.max(last.x + last.width, x + width);
            last.x = Math.min(last.x, x);
            last.width = end - last.x;
            continue;
          }
          boxes.push({
            character,
            x,
            y: (b.y - rect.y + b.height * 0.13) / scale.y,
            width,
            height: (b.height * 0.74) / scale.y,
          });
        }
      }
      // WebKit (Safari too) rounds each character's rect out to whole
      // pixels, so neighbours overlap by up to a pixel and their marks run
      // into each other. Neighbours split the overlap.
      // In order of place: right-to-left text isn't written in it.
      const placed = [...boxes].sort(
        (a, b) => Math.round(a.y) - Math.round(b.y) || a.x - b.x,
      );
      for (let i = 1; i < placed.length; i++) {
        const a = placed[i - 1] as (typeof boxes)[number];
        const b = placed[i] as (typeof boxes)[number];
        const overlap = a.x + a.width - b.x;
        if (overlap > 0 && overlap < 2 && Math.abs(a.y - b.y) < 1) {
          const middle = b.x + overlap / 2;
          a.width = middle - a.x;
          b.width -= middle - b.x;
          b.x = middle;
        }
      }
      // Where the loader cuts its text, a letter shows whole or not at all.
      const shownBoxes = clips
        ? boxes.filter(
            ({ x, y, width, height }) =>
              x > -1 &&
              x + width < rect.width / scale.x + 1 &&
              y + height < rect.height / scale.y + 1,
          )
        : boxes;
      return Object.freeze(
        shownBoxes.map(({ character, ...bounds }) =>
          Object.freeze({ character, bounds: Object.freeze(bounds) }),
        ),
      );
    };
    const supported =
      plain &&
      mask.length <= 256 &&
      // Brackets may be mirrored there, which their boxes don't say.
      !(
        /[()<>[\]{}]/.test(mask + value) &&
        this.ownerDocument.defaultView?.getComputedStyle(this).direction ===
          'rtl'
      );
    let maskCells: readonly GlyphCell[] = [];
    let valueCells: readonly GlyphCell[] = [];
    // Safari can move a running zoom on between two reads. Characters read on
    // both sides of such a step don't line up, so read them all again.
    // Without a box there is nothing to draw, so nothing to read.
    const seen = rect.width > 0 && rect.height > 0;
    for (let tries = 0; supported && seen && tries < 5; tries++) {
      if (this.#mask?.firstChild)
        maskCells = measure([this.#mask.firstChild as Text]);
      valueCells = measure(nodes);
      const now = this.getBoundingClientRect();
      if (now.x === rect.x && now.y === rect.y && now.width === rect.width)
        break;
      rect = now;
      scale = this.#scale();
    }
    // A letter sets at most 20 of its 35 marks (₪, @ and two more signs, up to
    // 23). The rest shows, faintly, only
    // while a short text waits.
    const marks = (cells: readonly GlyphCell[], unset = false) =>
      cells.reduce(
        (sum, cell) =>
          sum +
          (unset || isBlock(cell.character)
            ? matrixOf(cell).columns * 7
            : cell.character === ' '
              ? 0
              : 20),
        0,
      );
    const count = Math.max(
      marks(maskCells, showsUnset(maskCells)),
      marks(valueCells) + this.#source.length,
    );
    const precise =
      !!supported &&
      count <= 4096 &&
      documentDots(this.ownerDocument) + count <= 16384 &&
      rect.width > 0 &&
      rect.height > 0;
    // Characters that waited leave as they are, also when there are too many to
    // travel: no grid takes their place.
    this.toggleAttribute(
      'data-dotquilt-glyphs',
      precise || this.#source.length > 0,
    );
    // Content that isn't plain text reports again only after it was plain.
    if (!plain) this.report('generic-text-fallback', 'children');
    else this.accept('children');
    this.#surface = Object.freeze({
      family: 'text',
      width: rect.width / scale.x,
      height: rect.height / scale.y,
      input: Object.freeze({
        shapes: Object.freeze([]),
        mask: Object.freeze(maskCells),
        value: Object.freeze(valueCells),
        precise,
      }),
      source: this.#source,
      revealTargetIds: Object.freeze([...ids]),
    });
    return this.#surface;
  }
  #stopIdle(discard = false): void {
    this.#runner?.dispose();
    if (discard) {
      this.#runner = undefined;
      this.#runnerDefinition = undefined;
    }
    this.clearDeadline();
    setOwn(this, 'data-moving', undefined);
    answerPointer(this);
  }
  #drawIdle = (): void => {
    if (!this.isConnected || this.state !== 'pending') {
      this.#stopIdle(true);
      return;
    }
    if (this.#owner && this.#owner.presentation !== 'pending') {
      this.#stopIdle();
      return;
    }
    const surface = this[readSurface]('text');
    // Text that is too long has a field of its own, and its own message.
    if (!this.mask && !this.#value && this.#plain()[2])
      this.report('missing-mask', 'mask');
    if (
      !surface.input.precise ||
      !surface.input.mask.length ||
      media(this.ownerDocument.defaultView, '(forced-colors: active)')
    ) {
      this.#stopIdle();
      return;
    }
    const binding =
      this.animations.idle ?? this.preset?.animations?.idle ?? idle;
    const definition = definitionOf(binding);
    if (this.#runnerDefinition !== definition) {
      this.#runner?.dispose();
      this.#runner = definition.runner?.(
        this,
        (code) => this.report(code, 'animations'),
        this.#drawIdle,
      );
      this.#runnerDefinition = definition;
    }
    const moving = this.allowed(this.activity);
    setOwn(this, 'data-moving', moving ? '' : undefined);
    // The response answers the visitor, not the clock: it goes on for as long
    // as the placeholder shows, after the idle motion has stopped too.
    answerPointer(
      this,
      this.canAnimate() && {
        name: this.pointerResponse,
        target: this,
        painted: true,
        render: this.#drawIdle,
      },
    );
    if (!moving) this.clearDeadline();
    this.#runner?.draw(binding, !moving, this.speed);
    if (moving) this.arm(this.activity);
  };
  protected override render(): void {
    if (this.state !== 'pending') {
      if (this.#runner) {
        this.#source = this.#runner.capture?.() ?? Object.freeze([]);
        this.#stopIdle(true);
        this.#surface = undefined;
        if (this.state !== 'ready') this.#source = [];
      }
    }
    this[readSurface]('text');
    super.render();
    this.#drawIdle();
  }
}
export function registerTextLoader(): void {
  register('dotquilt-text-loader', TextLoader);
}
export type { PointerResponse } from './internal/pointer.js';
