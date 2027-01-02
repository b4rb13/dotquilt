import { customMark } from './custom-marks.js';
import { type LocalBox, localBox } from './local-box.js';
import { blockPitch } from './marks.js';

/** The offset of a repeating tile of `tile` px placed at `position` in `box` px. */
function gridOffset(position: string, box: number, tile: number): number {
  const value = parseFloat(position) || 0;
  const px = position.trim().endsWith('%')
    ? (value / 100) * (box - tile)
    : value;
  return tile > 0 ? ((px % tile) + tile) % tile : 0;
}

/** Plain numbers, so the resize check can compare measurements. */
function flat<K extends string>(
  axis: K,
  { step, offset }: { step: number; offset: number },
) {
  return { [`${axis}Step`]: step, [`${axis}Offset`]: offset } as Record<
    `${K}Step` | `${K}Offset`,
    number
  >;
}

/**
 * Where the CSS grid puts its marks along one axis: the distance between
 * mark centres and the pattern offset that reproduces them. `space` draws
 * only whole tiles, the first and last touching the edges.
 */
function gridAxis(
  win: Window & Partial<typeof globalThis>,
  repeat: string,
  position: string,
  box: number,
  tile: number,
) {
  const count = Math.floor(box / tile);
  if (repeat === 'space' && count >= 2) {
    let gap = (box - count * tile) / (count - 1);
    // WebKit rounds the space between two tiles to whole screen pixels. It
    // names Apple as its vendor on every system, Linux included.
    if (win.navigator.vendor.startsWith('Apple')) {
      const ratio = win.devicePixelRatio || 1;
      gap = Math.round(gap * ratio) / ratio;
    }
    const step = tile + gap;
    return { step, offset: (tile - step) / 2 };
  }
  return { step: tile, offset: gridOffset(position, box, tile) };
}

/** The size of the dots a surface draws, in px whatever unit it was set in. */
function dotSize(css: CSSStyleDeclaration): number {
  // `dotGrid` ends each dot half a pixel past `--s / 2 - .5px`.
  const stop = /radial-gradient.*? (-?[\d.]+)px/.exec(css.backgroundImage)?.[1];
  return stop ? 2 * Number(stop) + 1 : parseFloat(css.getPropertyValue('--s'));
}

/**
 * Where a CSS-painted surface draws its marks, relative to `bounds`: its box,
 * the mark size and pitch, and the grid offsets that reproduce the pattern.
 */
export function measureSurface(
  win: Window & Partial<typeof globalThis>,
  surface: Element,
  bounds: LocalBox,
) {
  const custom = customMark(surface.getAttribute('data-mark'));
  if (custom) return measureTiles(surface, bounds, custom.pitch, custom.size);
  const box = localBox(surface, bounds);
  const css = win.getComputedStyle(surface);
  // The tile is the pitch across and down; dashes have different ones.
  let [across = Number.NaN, down = across] = css.backgroundSize
    .split(/\s+/)
    .map(parseFloat);
  const size = dotSize(css);
  // A block's tile depends on its size (`--t` in dotGrid). Computed styles leave
  // it as `min(9px, 100%, max(33.3333%, …))`, where the first length is the pitch.
  if (Number.isNaN(across)) {
    const pitch = parseFloat(css.backgroundSize.slice(4));
    [across, down] = [box.width, box.height].map((side) =>
      blockPitch(pitch, side, size),
    ) as [number, number];
  }
  const repeat = css.backgroundRepeat.split(/\s+/);
  return {
    size: size || across / 2,
    x: box.left - bounds.left,
    y: box.top - bounds.top,
    width: box.width,
    height: box.height,
    across,
    down,
    // Where the CSS grid puts its marks, so the fields line up with them.
    ...flat(
      'column',
      gridAxis(
        win,
        repeat[0] ?? 'repeat',
        css.backgroundPositionX,
        box.width,
        across,
      ),
    ),
    ...flat(
      'row',
      gridAxis(
        win,
        repeat[1] ?? repeat[0] ?? 'repeat',
        css.backgroundPositionY,
        box.height,
        down,
      ),
    ),
  };
}

/**
 * Where a surface drawing a custom mark puts it: whole tiles of `pitch` from
 * the top left of its tiles svg (custom-surface.ts). A SkeletonText line is
 * that svg itself, and its mask ends it on its last whole mark (or its
 * first, when it is shorter than one).
 */
function measureTiles(
  surface: Element,
  bounds: LocalBox,
  pitch: number,
  size: number,
) {
  const tiles =
    surface.localName === 'svg'
      ? surface
      : surface.querySelector(':scope > svg[data-dotquilt-mark]');
  const box = localBox(tiles ?? surface, bounds);
  const trimmed =
    tiles === surface &&
    surface.ownerDocument.defaultView?.CSS?.supports?.(
      'width',
      'round(down, 1px, 1px)',
    )
      ? Math.max(1, Math.floor(box.width / pitch + 1e-6)) * pitch
      : box.width;
  return {
    size,
    x: box.left - bounds.left,
    y: box.top - bounds.top,
    width: trimmed,
    height: box.height,
    across: pitch,
    down: pitch,
    ...flat('column', { step: pitch, offset: 0 }),
    ...flat('row', { step: pitch, offset: 0 }),
  };
}
