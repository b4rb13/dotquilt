import type { ChartLoader } from './chart.js';
import { chartHandoff, richHandoff } from './internal/chart-participant.js';
import { node, register, upgradeProperties } from './internal/dom.js';
import { glide } from './internal/glide.js';
import type { HandoffSource } from './internal/handoff.js';
import { LoadingController } from './internal/loading-controller.js';
import { curves } from './internal/marks.js';
import { createSkeletonSource, loadMorph } from './internal/skeleton-source.js';
import { regionStyles } from './region-styles.js';
import type { SkeletonBlock } from './skeleton.js';
import type { TableLoader } from './table.js';
import type { LoadingState, RefreshEffect } from './types.js';
import type { TypingDots } from './typing.js';

type Changes = typeof import('./internal/changes.js');
/** Loads the first time a region asks for `refresh-effect="changes"`. */
let changes: Promise<Changes | undefined> | undefined;
export class LoadingRegion extends LoadingController<'region'> {
  #thread: HTMLElement | undefined;
  #pass: Animation[] = [];
  /** What the region showed when it began to refresh. */
  #before: readonly [Changes, ReturnType<Changes['shown']>] | undefined;
  #stop: (() => void) | undefined;
  /**
   * The refresh cue (design/SPEC.md): a row of marks along the top edge.
   * It sits just above the region, so the content never moves.
   */
  protected override refreshCue(): Element {
    if (!this.#thread) {
      // The marks, and their accent copy beside them for the glow; the
      // wrapper fades both in.
      this.#thread = node(this.ownerDocument, 'span', {
        part: 'refresh-thread',
        'aria-hidden': 'true',
      });
      this.#thread.append(
        node(this.ownerDocument, 'span', { class: 'thread' }),
        node(this.ownerDocument, 'span', { class: 'thread glow' }),
      );
    }
    return this.#thread;
  }
  static override observedAttributes = [
    ...LoadingController.observedAttributes,
    'refresh-effect',
  ];
  /** Whether a refresh shows which values changed when it lands. */
  get refreshEffect(): RefreshEffect {
    return this.getAttribute('refresh-effect') === 'changes'
      ? 'changes'
      : 'none';
  }
  set refreshEffect(value: RefreshEffect | undefined) {
    if (value === undefined) this.removeAttribute('refresh-effect');
    else this.setAttribute('refresh-effect', String(value));
  }
  protected override upgrade(): void {
    super.upgrade();
    upgradeProperties(this, ['refreshEffect']);
  }
  override attributeChangedCallback(
    name: string,
    old: string | null,
    value: string | null,
  ): void {
    if (name === 'state') this.#endChanges();
    if (name === 'refresh-effect') {
      if (value === 'changes')
        changes ??= import('./internal/changes.js').catch(() => undefined);
      else if (value !== null && value !== 'none') this.invalidOption(name);
    }
    super.attributeChangedCallback(name, old, value);
  }
  override update(
    patch: Parameters<LoadingController<'region'>['update']>[0] & {
      readonly refreshEffect?: RefreshEffect | undefined;
    },
  ): void {
    super.update(patch);
  }
  /** The row of marks leaves softly, and changed values take shape. */
  protected override refreshLanded(
    layer: HTMLElement,
    remove: () => void,
  ): void {
    const before = this.#before;
    this.#before = undefined;
    if (!this.canAnimate()) {
      remove();
      return;
    }
    try {
      const leaving = layer.animate(
        { opacity: [1, 0], visibility: ['visible', 'visible'] },
        { duration: 240, easing: curves.fade },
      );
      leaving.onfinish = () => {
        if (this.state !== 'refreshing') remove();
      };
      if (before) this.#stop = before[0].play(this, before[1]);
    } catch {
      remove();
      this.report('animation-failed', 'animations');
    }
  }
  #endChanges(): void {
    this.#stop?.();
    this.#stop = undefined;
  }
  /** It eases in, and the glow drifts along it once (2.8 s, under the 4 s limit). */
  protected override refreshStarted(cue: Element): void {
    for (const animation of this.#pass.splice(0)) animation.cancel();
    this.#endChanges();
    this.#before = undefined;
    if (this.refreshEffect === 'changes')
      changes?.then((module) => {
        if (module && this.state === 'refreshing')
          this.#before = [module, module.shown(this)];
      });
    if (!this.canAnimate()) return;
    try {
      this.#pass.push(
        cue.animate(
          { opacity: [0, 1] },
          { duration: 320, easing: curves.settle },
        ),
        (cue.lastElementChild as Element).animate(
          { maskPosition: ['-70% 0', '170% 0'] },
          { duration: 2800, easing: curves.sine },
        ),
      );
    } catch {
      this.report('animation-failed', 'animations');
    }
  }
  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#endChanges();
    this.#before = undefined;
    for (const animation of this.#pass.splice(0)) animation.cancel();
  }
  /** A region draws no marks of its own; its placeholder takes `mark`. */
  protected override get optionNames(): readonly string[] {
    return [
      ...super.optionNames.filter((name) => name !== 'mark'),
      'refreshEffect',
    ];
  }
  protected override contentChanged(): void {
    this.refresh();
  }
  protected override settled(): void {}
  protected override makeRoom(
    placeholder: HTMLElement,
    duration: number,
  ): Animation[] {
    return glide(this, placeholder, this.resources?.shownHeight(), duration);
  }
  protected override get family(): 'region' {
    return 'region';
  }
  protected override get styles(): readonly string[] {
    return regionStyles;
  }
  protected override placeholderChanged(
    placeholder: HTMLSlotElement,
    state: LoadingState,
  ): void {
    // The placeholder shows: fetch the reveal it will hand over with.
    if (state === 'pending') loadMorph();
    if (state === 'pending' && !placeholder.assignedNodes().length) {
      if (!placeholder.firstChild)
        placeholder.append(
          node(this.ownerDocument, 'span', { class: 'fallback' }),
        );
      this.report(
        'missing-placeholder',
        'placeholder',
        'a pending region has nothing in its placeholder slot',
      );
    }
  }
  protected participants(): (
    | SkeletonBlock
    | TypingDots
    | ChartLoader
    | TableLoader
  )[] {
    return [
      ...this.querySelectorAll<
        SkeletonBlock | TypingDots | ChartLoader | TableLoader
      >('[data-dotquilt-surface]'),
    ].filter((child) => child.owner === this);
  }
  protected override refreshParticipants(): void {
    for (const child of this.participants()) child.refresh();
  }
  protected override handoffSource(): HandoffSource {
    const participants = this.participants();
    const rich = participants.filter(
      (participant): participant is ChartLoader | TableLoader =>
        chartHandoff in participant,
    );
    const chart = rich[0];
    // A table hands over like every other placeholder (morph.ts) unless a
    // chart is in the placeholder or anyone picks an animation.
    const morph =
      !rich.some(
        (participant) => participant.localName === 'dotquilt-chart-loader',
      ) &&
      !this.animations.handoff &&
      !this.preset?.animations?.handoff &&
      !rich.some((participant) => participant[richHandoff]);
    if (chart && !morph) {
      const binding =
        this.animations.handoff ?? this.preset?.animations?.handoff;
      if (binding) return { binding, host: this, animation: binding.id };
      return chart[chartHandoff](this, rich);
    }
    const child = participants.find(
      (participant): participant is SkeletonBlock =>
        'animations' in participant && !(chartHandoff in participant),
    );
    return createSkeletonSource(child, this, participants);
  }
}
export function registerLoadingRegion(): void {
  register('dotquilt-region', LoadingRegion);
}
export { refreshStyles } from './internal/element.js';

export type RegionPreset = import('./internal/preset.js').Preset<'region'>;
