import type { ChartLoader } from './chart.js';
import { chartHandoff, richHandoff } from './internal/chart-participant.js';
import { node, register } from './internal/dom.js';
import { glide } from './internal/glide.js';
import type { HandoffSource } from './internal/handoff.js';
import { LoadingController } from './internal/loading-controller.js';
import { curves } from './internal/marks.js';
import { createSkeletonSource, loadMorph } from './internal/skeleton-source.js';
import { regionStyles } from './region-styles.js';
import type { SkeletonBlock } from './skeleton.js';
import type { TableLoader } from './table.js';
import type { LoadingState } from './types.js';
import type { TypingDots } from './typing.js';

export class LoadingRegion extends LoadingController<'region'> {
  #thread: HTMLElement | undefined;
  #pass: Animation[] = [];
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
  /**
   * The cue leaves softly, from wherever it had eased in to. A refresh shorter
   * than `delay` never showed it.
   */
  protected override refreshLanded(
    layer: HTMLElement,
    remove: () => void,
  ): void {
    try {
      if (this.canAnimate() && +getComputedStyle(layer).opacity) {
        layer.animate(
          { opacity: 0, visibility: ['visible', 'visible'] },
          { duration: 240, easing: curves.fade },
        ).onfinish = () => {
          if (this.state !== 'refreshing') remove();
        };
        return;
      }
    } catch {
      this.report('animation-failed', 'animations');
    }
    remove();
  }
  /**
   * It eases in after `delay`, and the glow drifts along it once (2.8 s, under
   * the 4 s limit). Without motion it still waits, then shows at once.
   */
  protected override refreshStarted(layer: HTMLElement, cue: Element): void {
    for (const animation of this.#pass.splice(0)) animation.cancel();
    const { delay } = this;
    const moves = this.canAnimate();
    const play = (
      target: Element,
      frames: PropertyIndexedKeyframes,
      duration: number,
      easing: string,
    ) =>
      this.#pass.push(
        target.animate(frames, { delay, duration, easing, fill: 'backwards' }),
      );
    try {
      if (moves || delay)
        play(layer, { opacity: [0, 1] }, moves ? 320 : 0, curves.settle);
      if (moves)
        play(
          cue.lastElementChild as Element,
          { maskPosition: ['-70% 0', '170% 0'] },
          2800,
          curves.sine,
        );
    } catch {
      this.report('animation-failed', 'animations');
    }
  }
  override disconnectedCallback(): void {
    super.disconnectedCallback();
    for (const animation of this.#pass.splice(0)) animation.cancel();
  }
  /** A region draws no marks of its own; its placeholder takes `mark`. */
  protected override get optionNames(): readonly string[] {
    return super.optionNames.filter((name) => name !== 'mark');
  }
  protected override contentChanged(): void {
    this.refresh();
  }
  protected override settled(): void {}
  /**
   * A React SuspenseRegion marks the end of its content. Content from the
   * server is there before React hydrates it and sets the state. React hides
   * the marker with an inline style while the content suspends again.
   */
  protected override arrived(): boolean {
    return (
      this.state === 'pending' &&
      !!this.querySelector(':scope > [data-dotquilt-shown]:not([style*=none])')
    );
  }
  /**
   * The content starts with an alert: nothing visible comes before it. One that
   * is always there, empty until something fails or hidden from view in a
   * pixel, doesn't count.
   */
  protected override failed(): boolean {
    let element: HTMLElement | undefined = this;
    do
      element = ([...element.children] as HTMLElement[]).find(
        (child) =>
          !child.slot &&
          child.ariaHidden !== 'true' &&
          child.offsetHeight > 2 &&
          (child.textContent?.trim() || !child.matches('[role=alert]')),
      );
    while (element && !element.matches('[role=alert]'));
    return !!element;
  }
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
    // A table hands over like every other placeholder (morph.ts), and so does
    // what surrounds a chart. Not a chart on its own, nor when anyone picks an
    // animation or says where the chart's line will be.
    const morph =
      participants.some(
        (participant) => participant.localName !== 'dotquilt-chart-loader',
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
