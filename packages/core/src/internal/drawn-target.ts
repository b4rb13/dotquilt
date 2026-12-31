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
    const floor = plotFloor(path);
    return {
      kind: 'points',
      points: Array.from({ length: steps + 1 }, (_, i) => {
        const { x, y } = path
          .getPointAtLength((i / steps) * length)
          .matrixTransform(matrix);
        return place(x, y);
      }),
      ...(floor === undefined ? {} : { baseline: place(0, floor).y }),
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

/**
 * Where the plot under a line ends, so its dots stop there and not at the
 * bottom of the box, among the axis labels. It is the lowest of what the chart
 * draws across the line's whole width: the area under it, an axis or a grid
 * line. Undefined when there is none.
 */
function plotFloor(line: SVGGeometryElement): number | undefined {
  const own = extent(line);
  let floor: number | undefined;
  for (const shape of line.ownerSVGElement?.querySelectorAll<SVGGeometryElement>(
    'path,line,polygon',
  ) ?? []) {
    if (shape === line || shape.closest('defs')) continue;
    const box = extent(shape);
    if (box.left > own.left + 2 || box.right < own.right - 2) continue;
    // Flat is an axis or a grid line, with the ticks at its ends. Taller and
    // filled is an area; anything else is another line.
    const flat = box.bottom - box.top < 10;
    if (!flat && getComputedStyle(shape).fill === 'none') continue;
    const y = flat ? box.top : box.bottom;
    if (y >= own.bottom - 1) floor = Math.max(floor ?? y, y);
  }
  return floor;
}

/**
 * A shape's edges on screen, without its stroke. getBoundingClientRect counts
 * the stroke and its corners in Firefox, and not in other browsers.
 */
function extent(shape: SVGGraphicsElement) {
  const { x, y, width, height } = shape.getBBox(),
    matrix = shape.getScreenCTM() ?? undefined,
    a = new DOMPoint(x, y).matrixTransform(matrix),
    b = new DOMPoint(x + width, y + height).matrixTransform(matrix);
  return {
    left: Math.min(a.x, b.x),
    right: Math.max(a.x, b.x),
    top: Math.min(a.y, b.y),
    bottom: Math.max(a.y, b.y),
  };
}
