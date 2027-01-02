import {
  ChangeDetectionStrategy,
  Component,
  input,
  ViewEncapsulation,
} from '@angular/core';
import type { Animations, LoadingState, RefreshEffect, Timing } from 'dotquilt';
import type { PointerResponse } from 'dotquilt/text';
import {
  type TextLoader as NativeTextLoader,
  registerTextLoader,
  type TextPreset,
} from 'dotquilt/text';
import { first, MarkLoader } from './host';
import { textCss } from './styles.generated';

/**
 * A value in the making: characters in marks that lock into the real text.
 * Its content is the value; `mask` gives the placeholder its shape in the
 * server HTML.
 */
@Component({
  selector: 'dotquilt-text-loader',
  template: `<span
      slot="placeholder"
      data-dotquilt-text-placeholder=""
      aria-hidden="true"
      inert
      >{{ initial().mask }}</span
    ><span
      data-dotquilt-text-content=""
      [attr.aria-hidden]="initial().pending ? 'true' : null"
      [attr.inert]="initial().pending ? '' : null"
      ><ng-content
    /></span>`,
  styles: [textCss],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'group',
    motion: 'paused',
    '[attr.state]': 'initial().state',
    '[attr.mask]': 'initial().mask',
    '[attr.mark]': 'mark() ?? null',
    '[attr.nonce]': "policyAttribute('nonce')",
    '[attr.data-dotquilt-style-href]':
      "policyAttribute('data-dotquilt-style-href')",
  },
})
export class TextLoader extends MarkLoader<NativeTextLoader> {
  /** The shape the placeholder shows, such as `$00,000`. */
  readonly mask = input<string>();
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
  /**
   * How fast the characters change, up to 4.
   * @default 1
   */
  readonly speed = input<number>();
  /**
   * How the marks answer a mouse or pen: `lift` lights them, `grow` swells
   * them, `part` moves them aside, `gather` draws them in, `ripple` sends rings
   * out and `trail` lights the path.
   * @default 'none'
   */
  readonly pointerResponse = input<PointerResponse>();
  /** The idle and handoff animations, built-in or from `defineAnimation()`. */
  readonly animations = input<Animations<'text'>>();
  /**
   * A named bundle of options from `definePreset()`. Explicit options win over
   * it.
   */
  readonly preset = input<TextPreset>();
  // Host and content attributes are the first render's only: from then on
  // the element owns them.
  protected readonly initial = first(() => {
    const mask = this.mask() ?? '';
    return {
      state: this.state(),
      mask: mask.length <= 256 ? mask : '',
      pending: this.state() === 'pending',
    };
  });
  constructor() {
    super();
    this.registerFirst(registerTextLoader);
    this.connect(registerTextLoader, () => ({
      state: this.state(),
      cycle: this.cycle(),
      delay: this.delay(),
      minDisplay: this.minDisplay(),
      refreshEffect: this.refreshEffect(),
      timing: this.timing(),
      speed: this.speed(),
      pointerResponse: this.pointerResponse(),
      animations: this.animations(),
      preset: this.preset(),
      mask: this.mask(),
    }));
  }
}
