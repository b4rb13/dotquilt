import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  input,
  ViewEncapsulation,
} from '@angular/core';
import type { Animations } from 'dotquilt';
import type { PointerResponse, TextFit } from 'dotquilt/skeleton';
import {
  type SkeletonBlock as NativeSkeletonBlock,
  type SkeletonCircle as NativeSkeletonCircle,
  type SkeletonLine as NativeSkeletonLine,
  type SkeletonText as NativeSkeletonText,
  registerSkeletonBlock,
  registerSkeletonCircle,
  registerSkeletonLine,
  registerSkeletonText,
  type SkeletonPreset,
} from 'dotquilt/skeleton';
import { wrapperSkeletonLines } from 'dotquilt/wrapper';
import { drawingTemplate, first, MarkLoader, patternTemplate } from './host';
import {
  skeletonBlockCss,
  skeletonCircleCss,
  skeletonLineCss,
  skeletonTextCss,
} from './styles.generated';

@Directive()
abstract class Shape<E extends HTMLElement> extends MarkLoader<E> {
  /**
   * How fast the idle motion runs, from above 0 up to 4.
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
  readonly animations = input<Animations<'skeleton'>>();
  /**
   * A named bundle of options from `definePreset()`. Explicit options win over
   * it.
   */
  readonly preset = input<SkeletonPreset>();
  protected readonly initial = first(() => ({
    speed: this.speed() ?? this.preset()?.speed ?? 1,
    pointerResponse:
      this.pointerResponse() ?? this.preset()?.pointerResponse ?? 'none',
  }));
  protected options(): object {
    return {
      animations: this.animations(),
      preset: this.preset(),
      speed: this.speed(),
      pointerResponse: this.pointerResponse(),
    };
  }
}

/** A rectangle of marks for images, charts and other blocks. */
@Component({
  selector: 'dotquilt-skeleton-block',
  template: drawingTemplate,
  styles: [skeletonBlockCss],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'aria-hidden': 'true',
    'data-dotquilt-surface': '',
    motion: 'paused',
    '[attr.speed]': 'initial().speed',
    '[attr.pointer-response]': 'initial().pointerResponse',
    '[attr.mark]': 'mark() ?? null',
    '[attr.nonce]': "policyAttribute('nonce')",
    '[attr.data-dotquilt-style-href]':
      "policyAttribute('data-dotquilt-style-href')",
  },
})
export class SkeletonBlock extends Shape<NativeSkeletonBlock> {
  constructor() {
    super();
    this.connect(registerSkeletonBlock, () => this.options());
  }
}

/** One line of text, drawn in marks. */
@Component({
  selector: 'dotquilt-skeleton-line',
  template: drawingTemplate,
  styles: [skeletonLineCss],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'aria-hidden': 'true',
    'data-dotquilt-surface': '',
    motion: 'paused',
    '[attr.speed]': 'initial().speed',
    '[attr.pointer-response]': 'initial().pointerResponse',
    '[attr.mark]': 'mark() ?? null',
    '[attr.nonce]': "policyAttribute('nonce')",
    '[attr.data-dotquilt-style-href]':
      "policyAttribute('data-dotquilt-style-href')",
  },
})
export class SkeletonLine extends Shape<NativeSkeletonLine> {
  constructor() {
    super();
    this.connect(registerSkeletonLine, () => this.options());
  }
}

/** A circle of marks for avatars and icons. */
@Component({
  selector: 'dotquilt-skeleton-circle',
  template: drawingTemplate,
  styles: [skeletonCircleCss],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'aria-hidden': 'true',
    'data-dotquilt-surface': '',
    motion: 'paused',
    '[attr.speed]': 'initial().speed',
    '[attr.pointer-response]': 'initial().pointerResponse',
    '[attr.mark]': 'mark() ?? null',
    '[attr.nonce]': "policyAttribute('nonce')",
    '[attr.data-dotquilt-style-href]':
      "policyAttribute('data-dotquilt-style-href')",
  },
})
export class SkeletonCircle extends Shape<NativeSkeletonCircle> {
  constructor() {
    super();
    this.connect(registerSkeletonCircle, () => this.options());
  }
}

/** A paragraph of lines, drawn in marks. */
@Component({
  selector: 'dotquilt-skeleton-text',
  // A line drawing a custom mark holds its tiles and carries its pitch as
  // its font size.
  template: `<span data-dotquilt-wrapper-static aria-hidden="true"
    ><span data-dotquilt-static
      >@for (width of lines().widths; track $index) {<svg
          data-dotquilt-static-line=""
          [attr.width]="width * 100 + '%'"
          height="14"
          [attr.data-mark]="drawn()?.mark.name ?? null"
          [attr.font-size]="drawn()?.mark.pitch ?? null"
        >@if (drawn(); as d) {@let n = $index;${patternTemplate}}</svg>}</span
    ></span
  >`,
  styles: [skeletonTextCss],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'aria-hidden': 'true',
    'data-dotquilt-surface': '',
    motion: 'paused',
    '[attr.speed]': 'initial().speed',
    '[attr.pointer-response]': 'initial().pointerResponse',
    '[attr.lines]': 'lines().count',
    '[attr.mark]': 'mark() ?? null',
    '[attr.fit]': 'fit() ?? null',
    '[attr.nonce]': "policyAttribute('nonce')",
    '[attr.data-dotquilt-style-href]':
      "policyAttribute('data-dotquilt-style-href')",
  },
})
export class SkeletonText extends Shape<NativeSkeletonText> {
  /**
   * How many lines, up to 50 (the `lines` input).
   * @default 3
   */
  readonly lineCount = input<number | undefined>(undefined, { alias: 'lines' });
  /**
   * `text` makes each line as tall as a line of the text around it, so the
   * placeholder is exactly as tall as that many lines of text. A heading gets
   * more rows of marks than body text.
   * @default 'none'
   */
  readonly fit = input<TextFit>();
  /** Each line's length as a share of the width. */
  readonly widths = input<readonly number[]>();
  protected readonly lines = first(() =>
    wrapperSkeletonLines(this.lineCount(), this.widths()),
  );
  constructor() {
    super();
    this.connect(registerSkeletonText, () => ({
      ...this.options(),
      lines: this.lineCount(),
      widths: this.widths(),
    }));
  }
}
