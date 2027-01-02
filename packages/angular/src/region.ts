import {
  ChangeDetectionStrategy,
  Component,
  contentChild,
  Directive,
  input,
  ViewEncapsulation,
} from '@angular/core';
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
import { first, Loader } from './host';
import { regionCss } from './styles.generated';

/** Marks the loader a region shows while pending: `<div dotquiltPlaceholder>`. */
@Directive({
  selector: '[dotquiltPlaceholder]',
  host: {
    slot: 'placeholder',
    'data-dotquilt-wrapper-slot': '',
    'aria-hidden': 'true',
    inert: '',
  },
})
export class DotquiltPlaceholder {}

/** Your own cue while a region refreshes: `<div dotquiltRefreshIndicator>`. */
@Directive({
  selector: '[dotquiltRefreshIndicator]',
  host: {
    slot: 'refresh-indicator',
    'data-dotquilt-wrapper-slot': '',
    'aria-hidden': 'true',
    inert: '',
  },
})
export class DotquiltRefreshIndicator {}

/**
 * Wraps content that loads: shows its `dotquiltPlaceholder` while pending,
 * keeps the content inert and hidden from assistive technology, then hands
 * over to it.
 */
@Component({
  selector: 'dotquilt-region',
  template: '<ng-content />',
  styles: [regionCss],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'group',
    motion: 'paused',
    '[attr.state]': 'initial().state',
    '[attr.data-presentation]': 'initial().state',
    '[attr.data-dotquilt-wrapper-empty]': "placeholder() ? null : ''",
    '[attr.nonce]': "policyAttribute('nonce')",
    '[attr.data-dotquilt-style-href]':
      "policyAttribute('data-dotquilt-style-href')",
  },
})
export class LoadingRegion extends Loader<NativeLoadingRegion> {
  /**
   * Whether the content is loading: `pending` shows the placeholder,
   * `refreshing` keeps the content usable with a quiet cue, `ready` hands over.
   * @default 'ready'
   */
  readonly state = input<LoadingState>('ready');
  /** Names one load. A new name starts a new load, even when the state stays the same. */
  readonly cycle = input<string | number>();
  /**
   * Milliseconds to wait before showing the placeholder, so fast loads don't
   * flicker. Up to 10000.
   * @default 0
   */
  readonly delay = input<number>();
  /**
   * Once a placeholder shows, keep it at least this many milliseconds, so it
   * never flashes. Up to 10000.
   * @default 0
   */
  readonly minDisplay = input<number>();
  /**
   * What shows when a refresh lands. `changes` draws a short run of marks where
   * a value changed, and the new value comes in as they leave; everything else
   * stays still.
   * @default 'none'
   */
  readonly refreshEffect = input<RefreshEffect>();
  /**
   * The handoff's length. `{ duration: 0 }` swaps at once, for errors. `easing`
   * changes the curve of chart and custom handoffs; the default one has its
   * own.
   */
  readonly timing = input<Timing>();
  /** The idle and handoff animations, built-in or from `defineAnimation()`. */
  readonly animations = input<Pick<Animations<'region'>, 'handoff'>>();
  /**
   * A named bundle of options from `definePreset()`. Explicit options win over
   * it.
   */
  readonly preset = input<RegionPreset>();
  /**
   * Parts of the content that settle in turn under a custom handoff, or a
   * TableLoader with a `targetProvider`.
   */
  readonly revealTargets = input<readonly RevealTarget[]>();
  protected readonly placeholder = contentChild(DotquiltPlaceholder);
  protected readonly initial = first(() => ({ state: this.state() }));
  constructor() {
    super();
    this.registerFirst(registerLoadingRegion);
    this.connect(registerLoadingRegion, () => ({
      state: this.state(),
      cycle: this.cycle(),
      delay: this.delay(),
      minDisplay: this.minDisplay(),
      refreshEffect: this.refreshEffect(),
      timing: this.timing(),
      animations: this.animations(),
      preset: this.preset(),
      revealTargets: this.revealTargets(),
    }));
  }
}
