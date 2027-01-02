/**
 * Default marks, from design/SPEC.md ("System, refined"). Every stylesheet
 * takes its dot size, spacing, colours and opacity from here, so the static
 * look, the idle motion and the painters agree. Apps override them through the
 * `--dotquilt-*` custom properties.
 *
 * Colours follow the page's `color-scheme` through `light-dark()`. CSS cannot
 * switch a number between themes, so both use one resting opacity: the dark
 * mark is #A3AFC2, which at 37% on the dark surface matches the spec's #8E99AB
 * at 44%.
 */
// Type imports only: a value import here would stop bundlers folding the
// constants below into plain strings, and every loader would then carry the
// ones it doesn't use.
import type { CustomMark } from './custom-marks.js';

export const markSize = 'var(--dotquilt-dot-size,4.4px)';
export const markGap = 'var(--dotquilt-dot-gap,4.6px)';
export const markColor = 'var(--dotquilt-color,light-dark(#6e7889,#a3afc2))';
export const glowColor =
  'var(--dotquilt-accent-color,light-dark(#4f8f93,#8dc4c5))';
/** Resting opacity of the marks. */
export const restOpacity = 0.37;
/** Opacity of the glow at its centre. */
export const peakOpacity = 0.9;

/**
 * TypingDots are larger than the field marks so they read as a status, not a
 * speck (the spec's mockup: 8 px dots, 6 px apart).
 */
export const typingSize = 'var(--dotquilt-dot-size,8px)';
export const typingGap = 'var(--dotquilt-dot-gap,6px)';

/** A line placeholder is two rows of marks tall, as in the spec's mockup. */
/**
 * Fills the container as a plain block does, less its own margins and insets,
 * also where a block would shrink. Every engine knows the prefixed name of
 * `stretch`; Firefox knows only that one.
 */
export const fillWidth = 'width:100%;width:-webkit-fill-available';
export const lineHeight = `calc(2*(${markSize} + ${markGap}))`;
/** How much of a line's last row may be missing, in px: no mark reaches into it. */
export const spareRow = { dot: 2.2, square: 2.2, dash: 3 } as const;

/**
 * Where a surface lays its marks: a chart's field and a line from the top
 * left, a block and a circle (the default) from the middle.
 */
type Start = 'field' | 'line' | 'block';
const centred = (start?: Start) => !start || start === 'block';

/**
 * A grid of round marks painted with CSS, used by static and skeleton surfaces.
 * By default only whole marks are drawn (`space`): blocks and circles of any
 * size spread the leftover evenly instead of clipping half a row at an edge.
 * Lines, exactly two rows tall, pass `line` and repeat from the left so their
 * columns line up. The 1 px soft edge keeps small marks round at 1× density.
 *
 * In a small block the tile (`--t`) shrinks when one more mark then fits: three
 * in 24 px instead of two in its corners, four in a 16 px icon instead of a
 * single dot, and five in a 44 px picture instead of four far apart. It never
 * gets too small for its mark, so a thin bar keeps its one row. blockPitch
 * works it out again in numbers. 14.28% is just under a seventh, so rounding
 * can't turn exactly seven tiles into six.
 */
export function dotGrid(start?: Start): string {
  const place = centred(start)
    ? 'center/var(--t) var(--t) space'
    : '0 0/var(--g) var(--g)';
  const tile = !centred(start)
    ? ''
    : '--t:min(var(--g),100%,max(100%/3,var(--s)*1.58),max(14.28%,var(--s)*1.8));';
  return `--s:${markSize};--g:calc(var(--s) + ${markGap});${tile}background:radial-gradient(circle,${markColor} calc(var(--s)/2 - .5px),#0000 calc(var(--s)/2 + .5px)) ${place}`;
}

/** The tile of `dotGrid` along one side of a block, in px. */
export const blockPitch = (pitch: number, side: number, size: number) =>
  Math.min(
    pitch,
    side,
    Math.max(side / 3, size * 1.58),
    Math.max(side * 0.1428, size * 1.8),
  );

/**
 * What forced colours (Windows contrast themes) draw in place of the marks. It
 * is a hairline, so unlike the marks it is at full strength, and it follows the
 * host's corners, which would cut it. The marks' shapes stay out of forced
 * colours: the mask of a square or a dash would erase the outline.
 */
export const outline = 'border:1px dotted;border-radius:inherit;opacity:1';

/**
 * The alternative marks (design/SPEC.md): width, height and the pitch across
 * and down. Squares are crisp at small sizes; dashes suit text lines and rows.
 */
export const shapes = {
  square: { width: 4, height: 4, across: 8.5, down: 8.5, radius: 1.1 },
  dash: { width: 9.4, height: 3.4, across: 13, down: 9.5, radius: 1.7 },
} as const;

/** A length in px, rounded so the CSS stays short. */
const px = (value: number) => `${Math.round(value * 100) / 100}px`;

/**
 * One mask layer: a band between `from` and `to` px, with a 1 px soft edge.
 * Without an angle it runs down the tile.
 */
function band(from: number, to: number, angle = ''): string {
  return `linear-gradient(${angle}#0000 ${px(from - 0.5)},#000 ${px(from + 0.5)},#000 ${px(to - 0.5)},#0000 ${px(to + 0.5)})`;
}

interface Shape {
  readonly width: number;
  readonly height: number;
  readonly across: number;
  readonly down: number;
  readonly radius: number;
}

/**
 * A grid of `shape` marks painted with CSS masks, so it needs no image and
 * passes a strict CSP. A square is a horizontal band intersected with a
 * vertical one; a dash adds two round caps, so its ends are round.
 */
function maskGrid(
  mark: keyof typeof shapes,
  shape: Shape,
  place?: string,
  repeat = 'space',
): string {
  const { width, height, across, down } = shape;
  const x = (across - width) / 2,
    y = (down - height) / 2;
  const rows = band(y, y + height);
  const layers =
    mark === 'square'
      ? [rows, band(x, x + width, '90deg,')]
      : [
          ...[x + height / 2, x + width - height / 2].map(
            (cx) =>
              `radial-gradient(circle at ${px(cx)} ${px(down / 2)},#000 ${px(height / 2 - 0.5)},#0000 ${px(height / 2 + 0.5)})`,
          ),
          rows,
          band(x + height / 2, x + width - height / 2, '90deg,'),
        ];
  const composite = mark === 'square' ? 'intersect' : 'add,add,intersect';
  const size = `${px(across)} ${px(down)}`;
  // Every layer shares one tile. The fill carries it too, so code that reads
  // the grid from the background (the dissolve, the chart and table fields)
  // finds the same marks.
  // From the top left, which needs no `place`, `mask` has set the rest.
  return `background:${markColor} ${place ?? '0 0'}/${size}${place ? ` ${repeat}` : ''};mask:${layers.join(',')};mask-size:${size};${place ? `mask-position:${place};mask-repeat:${repeat};` : ''}mask-composite:${composite}`;
}

/**
 * Squares or dashes for a skeleton or chart surface: whole marks only, spread
 * evenly, unless they start at the left, in a chart's field or in a line.
 *
 * A line needs its pitch in `--g` (lineTrim) and a block in `--t`
 * (wholeBlock). WebKit draws tiles a whole number of screen pixels wide, so
 * there a pitch of 8.5 px drifts along the surface and the trim would cut its
 * last square: in lines and blocks it is 9 px.
 */
export function shapeGrid(mark: keyof typeof shapes, start?: Start): string {
  if (start !== 'line' && start !== 'block')
    return maskGrid(mark, shapes[mark], start ? undefined : 'center');
  const across = Math.ceil(shapes[mark].across);
  if (start === 'line')
    return `--g:${across}px;${maskGrid(mark, { ...shapes[mark], across })}`;
  const down = Math.ceil(shapes[mark].down);
  const size = `--t:${across}px;${down === across ? '' : `--y:${down}px;`}`;
  return size + maskGrid(mark, { ...shapes[mark], across, down }, 'center');
}

/**
 * The dots' pitch in whole pixels. WebKit draws tiles a whole number of screen
 * pixels wide: any other pitch drifts along the surface, and the trim cuts its
 * last dots. Squares and dashes have whole pitches already (shapeGrid).
 */
const wholePitch = `--g:round(var(--s) + ${markGap},1px)`;

/**
 * Lines end on their last whole mark instead of a mark cut in half. It needs
 * CSS mod(); without it a line looks as before. Forced colours draw an
 * outline, so there nothing is cut. A custom mark's line trims itself, and its
 * rules (customLine, customTextLines) undo these.
 *
 * What is left over is at the end of the line. Text that runs right to left
 * ends at the left, so there the line moves over by as much.
 */
export function lineTrim(host: string, surface: string, below = '0'): string {
  const line = `${host} ${surface}`;
  return `@supports (width:mod(1px,1px)){@media(forced-colors:none){${line}{${wholePitch};clip-path:inset(0 mod(100%,var(--g)) ${below} 0)}${line}:dir(rtl){translate:mod(100%,var(--g))}}}`;
}

/**
 * `lineTrim` for a SkeletonLine, which can have any height: it ends on its last
 * whole row as well. A row may lose the empty space under its marks
 * (`spareRow`), which also forgives a height the browser rounded down. Only the
 * outline that forced colours draw has round ends: they would cut the corner
 * marks.
 */
export function lineRows(host: string, surface: string): string {
  const spare = `var(--e,clamp(.5px,${markGap}/2,${spareRow.dot}px))`;
  return `@media(forced-colors:active){${host}{border-radius:999px}}${lineTrim(host, surface, `max(0px,mod(100% + ${spare},var(--h,var(--g))) - ${spare})`)}`;
}

/**
 * A circle fades out over its last few pixels, so marks its edge would cut
 * read as softly faded instead of as slivers.
 */
export const circleEdge = `mask:radial-gradient(closest-side,#000 calc(100% - ${markSize}*.7),#0000)`;

/** The rows of a circle that `wholeCircle` can count, out from the middle: up to 12 marks across. */
const circleRows = [0, 1, 2, 3, 4, 5];

/** A CSS length in px as a number. */
const cssNumber = (length: string) => `tan(atan2(${length},1px))`;
/** A CSS length as a number of pitches (circleBoxes). */
const pitches = (length: string) => `tan(atan2(${length},1lh))`;

/**
 * A circle shows only the marks that fit in it whole (design/SPEC.md), at the
 * pitch of every other placeholder. Under 45 px that would be a square or a
 * plus of marks, so there the dots and their pitch shrink with the circle: a
 * fifth of it apart, they always make the round 3-5-5-5-3. Its marks are centred, with one in the
 * middle or none by how many fit across. Every row has a centred box as wide
 * as its whole marks and as tall as the rows inside it, and the mask `--m`,
 * all the boxes together, leaves out the marks the edge would cut. It is all
 * CSS, so server markup has it too.
 *
 * The pitch across is the surface's `line-height`, so the browser works it out
 * once and everything else counts in it, as `1lh` or as a plain number. A
 * custom property would be pasted in and worked out again at each of its uses,
 * about a hundred times per circle. In pitches:
 *
 * - `--r` is the circle's radius, and `--d` the pitch down;
 * - `--e` is a mark's radius, and `--i` how far a dash's straight part reaches
 *   to each side of its centre. A little over that, so that a row without room
 *   gets no width;
 * - `--u` and `--v` are half a pitch when an even number fits, otherwise 0.
 *
 * A last box covers any circle over 12 marks across: it keeps the soft edge
 * (circleEdge), where a cut mark is one of many. So does any circle in a
 * browser without CSS round() or `lh`.
 */
function circleBoxes(surface: string): string {
  // `--o` keeps a rounding error from losing a whole mark.
  const half = (across: string) =>
    `calc((1 - mod(max(1,round(down,${across} + var(--o),1)),2))/2*var(--k))`;
  const rows = circleRows.map((k) => {
    const down = `(${k} + var(--v))*var(--d)`;
    const across = `sqrt(max(0,pow(var(--r) - var(--e),2) - pow(${down},2))) - var(--i)`;
    return `linear-gradient(#000 0 0) center/max(0px,(round(down,${across} - var(--u),1) + var(--u))*2lh + 1lh) calc((${2 * k + 1} + 2*var(--v))*var(--d)*1lh) no-repeat`;
  });
  return `${surface}{--r:${pitches('50cqmin')};--u:${half('2*var(--r)')};--v:${half('2*var(--r)/var(--d)')};--m:${rows},linear-gradient(#000 0 0) 0/max(0px,(100cqmin - 13lh*var(--d))*99);mask:var(--m)}`;
}

const circleRules = (rules: readonly string[]) =>
  `@supports (width:round(down,1cqmin,1lh)){@media(forced-colors:none){${rules.join('')}}}`;

/** Where the grid of a circle's marks starts, so that they are centred. */
const circlePlace =
  'calc(50cqw + (var(--u) - .5)*1lh) calc(50cqh + (var(--v) - .5)*var(--d)*1lh)';

/**
 * The pitch of a circle's dots. Under 45 px it shrinks with the circle, so the
 * same rows of 3, 5, 5, 5 and 3 always fit. A circle just wide enough for six
 * dots (54 to 57 px) or eight (72 to 73) has no room for its rows' ends, and
 * would come to a point: there its dots move 1 px closer. Other counts have
 * the room.
 *
 * It is always whole pixels: WebKit rounds a background's tiles to them, so
 * any other pitch drifts away from the boxes, which then cut the last marks.
 * `--k` is 0 in a circle under five of them, which always gets one in the middle.
 */
function circlePitch(): string {
  const pitch = `${markSize} + ${markGap}`;
  const tighter = (across: number, room: number) =>
    `(100cqmin - ${markSize})/${room} + max(0px,(${across}*(${pitch}) - 100cqmin)*99)`;
  return `max(1px,round(down,min(${pitch},20cqmin,${tighter(6, 5.84)},${tighter(8, 7.63)}),1px))`;
}

/** A circle's whole dots (circleBoxes). `overlay` is the svg its dissolve draws in. */
export function wholeCircle(
  host: string,
  surface: string,
  overlay?: string,
): string {
  const dots = `${host} ${surface}`;
  // A small circle's own edge moves out, clear of its whole marks. Nothing is
  // left to clip, and in WebKit a round clip lets a hairline of the marks
  // under the mask through.
  const edge = `max(0px,(13*(${markSize} + ${markGap}) - 200%)*99)`;
  return circleRules([
    `${host}{container-type:size;overflow:visible;--d:1;--i:.001;--o:.01;--k:1;mask-image:radial-gradient(closest-side,#000 calc(100% - ${markSize}*.7 + ${edge}),#0000 calc(100% + ${edge}))}`,
    // After the grid's own `--s` and `--g`; squares, dashes and custom marks
    // set theirs over it.
    `${dots}{--s:min(${markSize},10cqmin);--g:1lh;--t:1lh}`,
    `${overlay ? `${dots},${host}>${overlay}` : dots}{line-height:${circlePitch()};--k:clamp(0,${cssNumber(`100cqmin - 5*(${markSize} + ${markGap})`)}*99,1);--e:${pitches(`min(${markSize},10cqmin)/2`)}}`,
    circleBoxes(overlay ? `${dots},${host}>${overlay}` : dots),
    `${dots}{background-position:${circlePlace};background-repeat:repeat}`,
  ]);
}

/**
 * A circle's whole squares, dashes and custom marks, over `wholeCircle`.
 * Squares and dashes are drawn with a mask of their own, so they move to a
 * layer inside the surface, which the boxes then mask.
 */
export function wholeCircleMarks(
  host: (mark?: keyof typeof shapes) => string,
  surface: string,
  overlay?: string,
): string {
  const { square, dash } = shapes;
  const custom = `${host()} ${surface}[data-mark]`;
  const tiles = `${custom}>svg[data-dotquilt-mark]`;
  const drawn = overlay ? `${tiles},${custom}~${overlay}` : tiles;
  const fit = 'max(1em,round(down,100% - .1em,1em))';
  const marks = ['square', 'dash'] as const;
  const both = (mark: keyof typeof shapes) =>
    `${host(mark)} ${surface}${overlay ? `,${host(mark)}>${overlay}` : ''}`;
  return circleRules([
    `${both('square')}{line-height:${square.across}px;--e:${2.4 / square.across};--k:1}`,
    `${both('dash')}{line-height:${dash.across}px;--d:${dash.down / dash.across};--i:${(dash.width / 2 - dash.radius) / dash.across};--e:${dash.radius / dash.across};--k:1}`,
    ...marks.map(
      (mark) =>
        `${host(mark)} ${surface}{background-color:#0000;background-position:${circlePlace};background-repeat:repeat;mask:var(--m)}${host(mark)} ${surface}:before{content:"";position:absolute;inset:0;${maskGrid(mark, shapes[mark], circlePlace, 'repeat')}}`,
    ),
    `${custom}{mask:none}`,
    // A custom mark's tiles are their own svg, one pitch to the em. How much
    // of a tile a mark fills isn't known here, so it counts as two thirds.
    `${drawn}{line-height:1;--d:1;--e:.34;--o:-.1;--k:1}`,
    circleBoxes(drawn),
    `${tiles}{width:${fit};height:${fit}}`,
  ]);
}

/**
 * TextLoader's placeholder has 2 px dots at a 6 px pitch; squares and dashes
 * keep that weight. Dashes read as hatching here (design/SPEC.md), but an app
 * that asks for them still gets them.
 */
const textShapes = {
  square: { width: 2, height: 2, across: 6, down: 6, radius: 0.5 },
  dash: { width: 4.2, height: 1.6, across: 6, down: 6, radius: 0.8 },
} as const;

/**
 * Ends TextLoader's plain grid on its last whole mark across and down. All its
 * marks share one 6 px tile, whose empty edge (0.9 px after a dash, 2 px under
 * a dot) may be cut. Browsers without CSS round() ignore the rule.
 */
export const wholeTextMarks =
  'clip-path:inset(0 calc(100% - max(6px,round(down,100% + .9px,6px))) calc(100% - max(6px,round(down,100% + 2px,6px))) 0)';

/**
 * Rules that draw TextLoader's placeholder with squares or dashes, in the
 * mark colour: the placeholder's own text is transparent, so `currentColor`
 * would draw nothing.
 */
export function textMarkShapes(
  host: (mark: keyof typeof shapes) => string,
  surface: string,
): string {
  return (['square', 'dash'] as const)
    .map(
      (mark) => `${host(mark)} ${surface}{${maskGrid(mark, textShapes[mark])}}`,
    )
    .join('');
}

/**
 * TypingDots shapes, from the spec's mockup: a square is 90% of the dot size,
 * and a dash is 80% of it tall and 2.7 times as wide as it is tall.
 */
export function typingShapes(
  host: (mark: keyof typeof shapes) => string,
  dot: string,
): string {
  return `${host('square')} ${dot}{width:calc(${typingSize}*.9);height:calc(${typingSize}*.9);border-radius:calc(${typingSize}*.25)}${host('dash')} ${dot}{width:calc(${typingSize}*2.16);height:calc(${typingSize}*.8);border-radius:999px}`;
}

/** Rules that give a painted surface its mark's pitch, for the fields that read it. */
export function markPitches(
  host: (mark: keyof typeof shapes) => string,
  surface: string,
): string {
  return (['square', 'dash'] as const)
    .map(
      (mark) =>
        `${host(mark)} ${surface}{background-size:${shapes[mark].across}px ${shapes[mark].down}px}`,
    )
    .join('');
}

/**
 * A drawn mark: the public `Mark` type. It is spelled out here so build
 * scripts that read these styles from source don't load the element types.
 */
export type Mark = 'dot' | keyof typeof shapes;

/**
 * What a loader draws: a built-in mark, or one an app defined (dotquilt/marks).
 * `markShapeOf` in custom-marks.ts reads it from a host.
 */
export type MarkShape = Mark | CustomMark;

/** The host's built-in mark; any other value, a custom mark's name included, draws dots. */
export function markOf(host: Element): Mark {
  const value = host.getAttribute('mark');
  return value === 'dash' || value === 'square' ? value : 'dot';
}

/** The default dot's radius. Painter commands give a radius; other marks scale from it. */
export const dotRadius = 2.2;

/**
 * The box a painter draws for a command of radius `r`: a circle for a dot,
 * and for squares and dashes the spec's shape scaled by `r` against the
 * default dot, so the default radius draws them at their spec size.
 */
export function markBox(
  mark: MarkShape,
  r: number,
): { width: number; height: number; radius: number } {
  if (mark === 'dot') return { width: 2 * r, height: 2 * r, radius: r };
  if (typeof mark !== 'string') {
    // A custom mark is drawn at its own size at the default radius.
    const side = (mark.size * r) / dotRadius;
    return { width: side, height: side, radius: 0 };
  }
  const shape = shapes[mark];
  const scale = r / dotRadius;
  return {
    width: shape.width * scale,
    height: shape.height * scale,
    radius: shape.radius * scale,
  };
}

/** Rules that draw `surface` with squares or dashes when `host(mark)` matches. */
export function markShapes(
  host: (mark: keyof typeof shapes) => string,
  surface: string,
  start?: Start,
): string {
  return (['square', 'dash'] as const)
    .map((mark) => `${host(mark)} ${surface}{${shapeGrid(mark, start)}}`)
    .join('');
}

/** Line placeholders are two rows of the host's mark tall. */
export function markLineHeights(
  host: (mark: keyof typeof shapes) => string,
): string {
  return (['square', 'dash'] as const)
    .map(
      (mark) =>
        `${host(mark)}{--h:${shapes[mark].down}px;--e:${spareRow[mark]}px;height:calc(2*var(--h))}`,
    )
    .join('');
}

/**
 * Custom marks (dotquilt/marks, design/custom-marks.md) draw as an inline svg
 * in each surface, whose pattern holds the path (custom-surface.ts). The svg
 * carries its pitch as its font size, a presentation attribute that a strict
 * CSP allows, so these shared rules fit it to whole tiles, `1em` being one
 * pitch, with no rule for any one mark. A surface smaller than one tile
 * still shows one, which its host clips: a 16 px block (1em, the default)
 * shows its 12 px marks whole in their 18 px tiles. Without CSS round() the
 * svg fills the surface. A surface drawing one is marked `data-mark`; its
 * own dots go.
 *
 * The tiles start where `start` lays a surface's marks. In forced colours the svg goes, as
 * the dots do.
 */
export function customTiles(surface: string, start?: Start): string {
  const svg = `${surface}>svg[data-dotquilt-mark]`;
  const whole = 'max(1em,round(down,100%,1em))';
  const place = centred(start)
    ? 'left:50%;top:50%;translate:-50% -50%'
    : 'left:0;top:0';
  return `${surface}[data-mark]{${start === 'block' ? '--t:1px;--y:1px;' : ''}background:none;mask:none}${svg}{position:absolute;${place};overflow:hidden;width:100%;height:100%;width:${whole};height:${whole};fill:${markColor}}@media(forced-colors:active){${svg}{display:none}}`;
}

/**
 * A chart's static field ends on its last whole column and row, instead of on
 * marks its edges cut. Its box is trimmed, so this holds for every mark; the
 * last tile may lose the empty space after its mark. Without CSS round() the
 * field fills its host. `marks` with none given is the default dot.
 */
export function wholeField(
  surface: (mark?: keyof typeof shapes) => string,
  marks?: readonly (keyof typeof shapes)[],
): string {
  const side = (pitch: string, gap: string) =>
    `round(down,calc(100% + ${gap}),${pitch})`;
  const rules = marks
    ? `${marks
        .map((mark) => {
          const { width, height, across, down } = shapes[mark];
          return `${surface(mark)}{width:${side(px(across), px((across - width) / 2))};height:${side(px(down), px((down - height) / 2))}}`;
        })
        .join('')}${surface()}[data-mark]{width:100%;height:100%}`
    : `${surface()}{width:${side('var(--g)', `${markGap}/2`)};height:${side('var(--g)', `${markGap}/2`)}}`;
  return `@media(forced-colors:none){${rules}}`;
}

/**
 * WebKit rounds the space it spreads between tiles to whole screen pixels, so
 * a block of most sizes ended on a column or row of cut marks. There the
 * surface is trimmed to whole tiles instead, in the middle of its host: with
 * nothing left to spread, nothing is rounded. Only WebKit knows
 * `hanging-punctuation`, and it has no forced colours. Without a `surface` the
 * rule is for nesting inside the surface's own.
 */
export function wholeBlock(surface = ''): string {
  // Half of what whole tiles leave over, on both sides of the box.
  const spare = (tile: string) => `calc(mod(100%,${tile})/2)`;
  const rule = `${wholePitch};inset:${spare('var(--y,var(--t))')} ${spare('var(--t)')}`;
  return `@supports (hanging-punctuation:last){${surface ? `${surface}{${rule}}` : rule}}`;
}

/**
 * A SkeletonLine drawing a custom mark is one row of it tall: its surface
 * holds the row in flow, so the host takes the row's height (design/
 * custom-marks.md). `host` matches a line drawing a custom mark. Its ends
 * are square: its marks are whole, and a round end would only clip them.
 * In forced colours the row keeps its height but hides its marks, so the
 * line shows only its outline, as a dot line does.
 */
export function customLine(host: string, surface: string): string {
  const row = `${host} ${surface}>svg[data-dotquilt-mark]`;
  return `${host}{height:auto;border-radius:0}${host} ${surface}[data-mark]{position:relative;inset:auto;clip-path:none;translate:none}${row}{position:relative;display:block;height:1em}@media(forced-colors:active){${row}{visibility:hidden}}`;
}

/**
 * A SkeletonText line drawing a custom mark: the line is itself an svg, with
 * the mark's pitch as its font size and the tiles inside. It is one row tall
 * and ends on its last whole mark, showing at least one. In forced colours it
 * keeps only the outline, whole, as dot lines do.
 */
export function customTextLines(line: string): string {
  return `${line}[data-mark]{height:1em;border-radius:0;background:none;clip-path:none;fill:${markColor};mask:none;mask:linear-gradient(#000 0 0) 0 0/max(1em,round(down,100%,1em)) 100% no-repeat}${line}[data-mark]:dir(rtl){translate:mod(100%,1em)}@media(forced-colors:active){${line}[data-mark]{mask:none}${line}[data-mark]>*{display:none}}`;
}

/**
 * SkeletonText's `fit="text"`: as many lines of text would take the same
 * place. Each line sits in the middle of a row one line height (`1lh`) tall,
 * whatever it draws. Under 24 px the dots shrink with the row, so a line's two
 * rows of dots still read as one line and not as part of a grid. Their pitch
 * is whole pixels, for the reason in `circlePitch`.
 *
 * A line has as many rows of marks as cover its letters, two to five, and
 * stays one pitch (`--h` for squares and dashes) short of the line height, so
 * two lines never read as one block. The handoff counts them the same way for
 * the real text (`textRows` in morph.ts), so a heading keeps its rows as it
 * lands. No round ends: they would cut the corner marks of a tall line.
 */
export function fitLines(host: string, lines: string, line: string): string {
  const pitch = 'var(--h,var(--g))';
  return `@supports (height:round(1lh,1px)){${host} ${lines}{grid-auto-rows:1lh;align-items:center;gap:0}${host} ${line}{--s:min(${markSize},.18lh);--g:round(min(${markSize} + ${markGap},.37lh),1px);height:max(2*${pitch},round(min(1.2em,1lh - ${pitch},5*${pitch}),${pitch}));border-radius:0}}`;
}

/**
 * TypingDots drawing a custom mark: each dot holds one mark at its own size.
 * The mark's svg carries the definition's gap as its font size, so `1em`
 * spaces the dots by it. Forced colours keep them, in the system colour.
 */
export function customTypingDots(host: string, dot: string): string {
  const one = `${host} ${dot}[data-mark]`,
    next = `${one}+${dot}[data-mark]`;
  return `${one}{width:auto;height:auto;background:none;border-radius:0}${next}{margin-inline-start:0}${one}>svg{display:block;fill:${markColor}}${next}>svg{margin-inline-start:1em}@media(forced-colors:active){${one}>svg{fill:CanvasText}}`;
}

/**
 * The idle glow's profile across the field: a Gaussian, exp(-d²) for d in
 * [-3.2, 3.2] standard deviations, in mask alpha. The mask is 128% of the
 * field wide, because one deviation is 20% of the field. The stops without a
 * position are evenly spaced.
 */
export const glowMask =
  'linear-gradient(104deg,#0000 12.5%,#00000005 18.75%,#0000001b,#0000005e,#000000c7,#000,#000000c7,#0000005e,#0000001b,#00000005 81.25%,#0000 87.5%) 0 0/128% 100% no-repeat';

/** Motion curves from the spec. */
export const curves = {
  /** Content entering and UI transitions: a long tail, no overshoot. */
  settle: 'cubic-bezier(.22,1,.36,1)',
  /** Opacity of revealed content. */
  fade: 'cubic-bezier(.33,0,.2,1)',
  /** Marks, the idle glow and chart glides. */
  sine: 'cubic-bezier(.37,0,.63,1)',
} as const;

/**
 * The handoff (design/SPEC.md): 1.1 s in all. Content fades in over 700 ms
 * while a 2 px blur clears, and rises 5 px over 910 ms. Marks dim, shrink by
 * 30% and drift up 3 px. An explicit `timing.duration` scales every part.
 */
export const handoff = {
  duration: 1100,
  contentFade: 700,
  contentRise: 910,
  risePx: 5,
  blurPx: 2,
  markShrink: 0.3,
  markDriftPx: 3,
} as const;

/**
 * The "take shape, then hand over" handoff (design/SPEC.md), shared by every
 * loader: marks travel in a wave to the real content's shape, then the content
 * wipes in along a soft front and the marks leave where it passes them.
 */
export const morphTiming = {
  /** Each mark's own journey, as a share of the handoff. */
  travel: 0.34,
  /** How much later the far end of the content starts travelling. */
  stagger: 0.2,
  /** When the content starts to wipe in. */
  wipeStart: 0.46,
  /** Width of the soft front, in px. */
  edge: 36,
  /** The wipe on its own, in ms, while the morph hasn't loaded. */
  plain: 700,
  /** Opacity of a mark that has arrived. */
  arrive: 0.62,
} as const;
