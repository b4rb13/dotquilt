import { skeletonTextStyles } from './catalog-styles.js';
import { boundedCount, lineWidths } from './internal/count.js';
import { node, register, upgradeProperties } from './internal/dom.js';
import { SkeletonBlock } from './skeleton-block.js';

/** What a SkeletonText's height follows. */
export type TextFit = 'none' | 'text';

export class SkeletonText extends SkeletonBlock {
  static override observedAttributes = [
    ...SkeletonBlock.observedAttributes,
    'lines',
    'fit',
  ];
  #widths: readonly number[] = [];
  #geometry = '';
  /**
   * How many lines, up to 50.
   * @default 3
   */
  get lines(): number {
    return boundedCount(this.getAttribute('lines') ?? 3, 3, 50);
  }
  set lines(value: number | undefined) {
    if (value === undefined) this.removeAttribute('lines');
    else this.setAttribute('lines', String(value));
  }
  /**
   * `text` makes each line as tall as a line of the text around it, so the
   * placeholder is exactly as tall as that many lines of text. A heading gets
   * more rows of marks than body text.
   * @default 'none'
   */
  get fit(): TextFit {
    return this.getAttribute('fit') === 'text' ? 'text' : 'none';
  }
  set fit(value: TextFit | undefined) {
    if (value === undefined) this.removeAttribute('fit');
    else this.setAttribute('fit', String(value));
  }
  /**
   * Each line's length as a share of the width, from above 0 to 1. The last
   * line is shorter by default.
   */
  get widths(): readonly number[] {
    return this.#widths;
  }
  set widths(value: readonly number[] | undefined) {
    if (value !== undefined && !Array.isArray(value)) {
      this.report('invalid-widths', 'widths');
      this.#widths = [];
    } else {
      const source = value ?? [];
      let valid = source.length <= this.lines;
      if (!valid) this.report('excess-widths', 'widths');
      this.#widths = Object.freeze(
        source.slice(0, 50).map((width) => {
          if (
            typeof width === 'number' &&
            Number.isFinite(width) &&
            width > 0 &&
            width <= 1
          )
            return width;
          valid = false;
          this.report('invalid-width', 'widths');
          return Number.NaN;
        }),
      );
      if (valid) this.accept('widths');
    }
    this.requestRender();
  }
  protected override get styles(): readonly string[] {
    return skeletonTextStyles;
  }
  override connectedCallback(): void {
    upgradeProperties(this, ['lines', 'fit', 'widths']);
    super.connectedCallback();
    this.#geometry = '';
  }
  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#geometry = '';
  }
  override attributeChangedCallback(
    name: string,
    old: string | null,
    value: string | null,
  ): void {
    if (name === 'lines' && value !== null) {
      const count = Number(value);
      if (!Number.isInteger(count) || count <= 0 || !Number.isFinite(count))
        this.invalidOption('lines');
      else if (count > 50) this.report('line-limit', 'lines');
    }
    if (name === 'fit' && value !== null && !['none', 'text'].includes(value))
      this.invalidOption('fit');
    super.attributeChangedCallback(name, old, value);
  }
  override update(
    patch: Parameters<SkeletonBlock['update']>[0] & {
      readonly lines?: number | undefined;
      readonly fit?: TextFit | undefined;
      readonly widths?: readonly number[] | undefined;
    },
  ): void {
    super.update(patch);
  }
  protected override get optionNames(): readonly string[] {
    return [...super.optionNames, 'lines', 'fit', 'widths'];
  }
  protected override render(): void {
    const widths = lineWidths(this.lines, this.#widths);
    const geometry = widths.join(',');
    if (geometry !== this.#geometry && this.shadowRoot) {
      const layers = this.shadowRoot.querySelectorAll('.lines');
      if (!layers.length)
        for (const layer of [...this.shadowRoot.children])
          if (layer.localName === 'div') layer.remove();
      // The lines, and the idle glow's copy.
      for (const [i, glow] of ['', 'pulse'].entries()) {
        const layer =
          layers[i] ??
          node(this.ownerDocument, 'div', {
            class: glow ? `lines ${glow}` : 'lines',
            'aria-hidden': 'true',
          });
        layer.replaceChildren();
        for (const width of widths) {
          const line = this.ownerDocument.createElementNS(
            'http://www.w3.org/2000/svg',
            'svg',
          );
          line.setAttribute('class', 'line surface');
          line.setAttribute('part', 'surface');
          line.setAttribute('width', `${width * 100}%`);
          line.setAttribute('height', '18');
          layer.append(line);
        }
        this.shadowRoot.append(layer);
      }
      this.#geometry = geometry;
    }
    super.render();
  }
}
export function registerSkeletonText(): void {
  register('dotquilt-skeleton-text', SkeletonText);
}
