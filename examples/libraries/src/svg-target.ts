import type { TargetProvider } from 'dotquilt/chart';

// Reads where a chart library has really drawn its line or bars, so the
// marks land on them exactly: no scales, margins or axis widths to copy.

/** The line drawn by the SVG path that `selector` finds inside `root`. */
export function lineTarget(
  root: () => HTMLElement | null,
  selector: string,
): TargetProvider {
  return ({ height }) => {
    const box = root();
    const path = box?.querySelector<SVGPathElement>(selector);
    const matrix = path?.getScreenCTM();
    const length = path?.getTotalLength();
    if (!box || !path || !matrix || !length) return null;
    const origin = box.getBoundingClientRect();
    const points = Array.from({ length: 65 }, (_, i) => {
      const at = path
        .getPointAtLength((i / 64) * length)
        .matrixTransform(matrix);
      return { x: at.x - origin.left, y: at.y - origin.top };
    });
    return { kind: 'line', points, baseline: height };
  };
}

/** The bars drawn by the SVG shapes that `selector` finds inside `root`. */
export function barTarget(
  root: () => HTMLElement | null,
  selector: string,
): TargetProvider {
  return ({ height }) => {
    const box = root();
    const shapes = box?.querySelectorAll(selector);
    if (!box || !shapes?.length) return null;
    const origin = box.getBoundingClientRect();
    const bars = Array.from(shapes, (shape) => {
      const { left, top, width, height } = shape.getBoundingClientRect();
      return { x: left - origin.left, y: top - origin.top, width, height };
    });
    const baseline = Math.max(...bars.map((bar) => bar.y + bar.height));
    return { kind: 'bar', bars, baseline: baseline || height };
  };
}
