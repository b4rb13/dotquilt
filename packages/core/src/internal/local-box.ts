/**
 * A box in the page's own pixels. getBoundingClientRect() answers in screen
 * pixels, with every transform around the element applied: a dialog zooming
 * in, or an app that scales its whole canvas. Marks are drawn inside those
 * transforms, so measuring for them has to undo the scale first.
 */
export interface LocalBox {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly width: number;
  readonly height: number;
  /** Screen pixels per page pixel. */
  readonly scaleX: number;
  readonly scaleY: number;
}
type Scale = Pick<LocalBox, 'scaleX' | 'scaleY'>;

/** `rect` at the scale measured for the host it is drawn in. */
export const localRect = (
  rect: DOMRect,
  { scaleX, scaleY }: Scale,
): LocalBox => ({
  left: rect.left / scaleX,
  top: rect.top / scaleY,
  right: rect.right / scaleX,
  bottom: rect.bottom / scaleY,
  width: rect.width / scaleX,
  height: rect.height / scaleY,
  scaleX,
  scaleY,
});

/** An element's box at the scale of the host it is drawn in. */
export const localBox = (element: Element, scale: Scale): LocalBox =>
  localRect(element.getBoundingClientRect(), scale);

/** A host's own box, and the scale it is shown at. */
export function hostBox(host: HTMLElement): LocalBox {
  const rect = host.getBoundingClientRect();
  // offsetWidth is a whole number: less than a pixel off is its rounding.
  const scale = (drawn: number, own: number) =>
    drawn && own && Math.abs(drawn - own) >= 1 ? drawn / own : 1;
  return localRect(rect, {
    scaleX: scale(rect.width, host.offsetWidth),
    scaleY: scale(rect.height, host.offsetHeight),
  });
}

/**
 * Whether a host's box changed for good. During a zoom only its size can be
 * compared, to the pixel: Safari moves a running zoom on between two reads.
 */
export function boxChanged(before: LocalBox, after: LocalBox): boolean {
  const zooming =
    before.scaleX !== after.scaleX || before.scaleY !== after.scaleY;
  const keys = ['width', 'height', 'left', 'top'] as const;
  return keys
    .slice(0, zooming ? 2 : 4)
    .some(
      (key) => Math.abs(before[key] - after[key]) >= (zooming ? 1 : 1 / 64),
    );
}

/**
 * Calls `changed` once one of `elements` gets another layout size. Transforms
 * don't count: a dialog zooming in changes every rect on every frame, and in
 * Safari even between two reads in one task.
 */
export function watchSizes(
  elements: Iterable<HTMLElement>,
  changed: () => void,
): ResizeObserver {
  const whole = (element: HTMLElement) =>
    `${element.offsetWidth} ${element.offsetHeight}`;
  const sizes = new Map<Element, string>();
  for (const element of elements) sizes.set(element, whole(element));
  const seen = new Map<Element, readonly [number, number]>();
  const observer = new ResizeObserver((entries) => {
    for (const { target, borderBoxSize } of entries) {
      const { inlineSize = 0, blockSize = 0 } = borderBoxSize[0] ?? {};
      const before = seen.get(target);
      seen.set(target, [inlineSize, blockSize]);
      // The first report is the size to compare with, unless it changed since.
      if (
        before
          ? Math.abs(before[0] - inlineSize) >= 1 / 64 ||
            Math.abs(before[1] - blockSize) >= 1 / 64
          : sizes.get(target) !== whole(target as HTMLElement)
      ) {
        changed();
        return;
      }
    }
  });
  for (const element of sizes.keys()) observer.observe(element);
  return observer;
}
