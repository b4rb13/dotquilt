import type { ChartVariant, TargetGeometry } from '../chart.js';

/**
 * Where a chart library has really drawn its line, bars or points: what
 * `selector` finds in the region's content, measured in the loader's own box.
 * The marks then land on them exactly, with no scales, margins or axis widths
 * to repeat. Returns null when the content has no such shape.
 */
export function drawnTarget(
  loader: HTMLElement,
  region: Element,
  selector: string,
  variant: ChartVariant,
): TargetGeometry | null {
  const shapes = [...region.querySelectorAll(selector)].filter(
    (shape) => !shape.closest('[slot=placeholder]'),
  );
  const first = shapes[0];
  if (!first) return null;
  const box = loader.getBoundingClientRect(),
    css = getComputedStyle(loader),
    // An ancestor may be scaled; the marks are drawn before that.
    zoom = box.width / loader.offsetWidth || 1,
    left = box.left / zoom + loader.clientLeft + parseFloat(css.paddingLeft),
    top = box.top / zoom + loader.clientTop + parseFloat(css.paddingTop);
  const place = (x: number, y: number) => ({
    x: x / zoom - left,
    y: y / zoom - top,
  });
  if (variant === 'line') {
    const path = first as SVGGeometryElement,
      matrix = path.getScreenCTM(),
      length = path.getTotalLength();
    if (!matrix || !length) return null;
    const steps = Math.min(256, Math.max(64, Math.round(length / 12)));
    return {
      kind: 'points',
      points: Array.from({ length: steps + 1 }, (_, i) => {
        const { x, y } = path
          .getPointAtLength((i / steps) * length)
          .matrixTransform(matrix);
        return place(x, y);
      }),
    };
  }
  const rects = shapes.map((shape) => {
    const { x, y, width, height } = shape.getBoundingClientRect();
    return { ...place(x, y), width: width / zoom, height: height / zoom };
  });
  return variant === 'bar'
    ? {
        kind: 'bar',
        bars: rects,
        baseline: Math.max(...rects.map((bar) => bar.y + bar.height)),
      }
    : {
        kind: 'scatter',
        points: rects.map(({ x, y, width, height }) => ({
          x: x + width / 2,
          y: y + height / 2,
        })),
      };
}
