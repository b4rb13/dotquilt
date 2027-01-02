import { type Box, inside, radiusOf, relative, round } from './boxes.js';
import { createEffect } from './effect.js';
import { frames } from './frames.js';
import type { HandoffDriver, HandoffRequest } from './handoff.js';
import { listItems } from './items.js';
import { available, lease } from './ledger.js';
import { hostBox, type LocalBox, localBox, localRect } from './local-box.js';
import { dotRadius, markBox, morphTiming, restOpacity } from './marks.js';
import { clamp } from './math.js';
import {
  type Kind,
  type Landing,
  type MarkSource,
  morphMarks,
  type Part,
  type Seed,
  typingPart,
} from './morph-marks.js';
import { skeletonParts } from './skeleton-marks.js';

/**
 * The region handoff (design/SPEC.md, "take shape, then hand over"), the
 * chart's handoff for every other placeholder:
 *
 * 1. Take shape. Each mark travels in a wave to where the real content is:
 *    lines grow or shrink to the length of each real text line, blocks and
 *    circles reshape to the real image or avatar, typing dots unroll into the
 *    message, and a placeholder card or bubble grows to the real one's size.
 *    In a list or a grid each item becomes the real item in the same place
 *    (items.ts): spare ones fade where they are, and items with no
 *    placeholder unfold in theirs.
 * 2. Hand over. The content wipes in along a soft front at the idle glow's
 *    angle, and the marks leave exactly where the front passes them.
 *
 * Geometry is read once, when the region becomes ready; the content is
 * already laid out (hidden) while pending, so its lines and boxes are known.
 *
 * Meanwhile the region glides from the height it had to its content's, so
 * nothing below it jumps.
 */

/** The front's direction: the idle glow's 104°, so lower lines follow a little later. */
const ax = Math.sin((104 * Math.PI) / 180),
  ay = -Math.cos((104 * Math.PI) / 180);
const front = (x: number, y: number) => x * ax + y * ay;
const sine = (t: number) => 0.5 - Math.cos(Math.PI * clamp(t)) / 2;
const settle = (t: number) => 1 - (1 - clamp(t)) ** 3;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const svgns = 'http://www.w3.org/2000/svg';

interface Atom {
  readonly element?: Element;
  readonly kind: Kind | 'run';
  readonly box: Box;
  /** A box with text in it: a card, a badge, a button. */
  readonly text?: boolean;
}
interface Travel {
  readonly from: Seed;
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly born: boolean;
  readonly dies: boolean;
  /** Stays where it is until the front passes: a mark with nowhere to go. */
  readonly holds?: boolean;
  /** Appears where it ends up: a mark with nothing near to come from. */
  readonly appears?: boolean;
  /** 0 at the front's start, 1 at its end: when this mark sets off. */
  readonly order: number;
  /** A chart's mark on its line, bars or points: how strong it is there. */
  readonly lands?: Landing;
  /** The placeholder card it is in, and moves with. */
  readonly card?: Element | undefined;
}

const centre = (box: Box) => [box.x + box.w / 2, box.y + box.h / 2] as const;

// An alpha of 0: the fourth number with commas, or the one after a slash. The
// 0 that ends `rgb(0, 0, 0)` is black's blue.
const transparent = (value: string) =>
  value === 'transparent' || /((,[^,]+){2},|\/)\s*0\)$/.test(value);
/** Has a background, a shadow or a full border: something you can see as a shape. */
function visual(css: CSSStyleDeclaration): boolean {
  return (
    // A gradient in the letters themselves is text, not a shape behind it.
    (css.backgroundClip !== 'text' &&
      (css.backgroundImage !== 'none' || !transparent(css.backgroundColor))) ||
    css.boxShadow !== 'none' ||
    ['top', 'right', 'bottom', 'left'].every(
      (side) => parseFloat(css.getPropertyValue(`border-${side}-width`)) > 0,
    )
  );
}
/** Hides what is behind it: no alpha in its colour. */
const opaque = (element: Element) =>
  !/^rgba|\/|^transparent/.test(getComputedStyle(element).backgroundColor);
/** Comes after `element`, so it lies on top where they overlap. */
const follows = (other: Element, element: Element) =>
  element.compareDocumentPosition(other) === Node.DOCUMENT_POSITION_FOLLOWING;
const lies = (cover: Atom, shape: Atom) =>
  !!cover.element && !!shape.element && follows(cover.element, shape.element);
/** The region's content nodes: everything not slotted elsewhere. */
function contentNodes(region: HTMLElement): Node[] {
  return [...region.childNodes].filter(
    (node) =>
      !(node instanceof Element) ||
      (!node.slot &&
        !node.matches(
          'style,script,template,[data-dotquilt-placeholder],[data-dotquilt-style],[data-dotquilt-static]',
        )),
  );
}

/** A box by its edges, in viewport px. */
interface Edges {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}
const unclipped: Edges = {
  left: Number.NEGATIVE_INFINITY,
  top: Number.NEGATIVE_INFINITY,
  right: Number.POSITIVE_INFINITY,
  bottom: Number.POSITIVE_INFINITY,
};
const intersect = (a: Edges, b: Edges): Edges => ({
  left: Math.max(a.left, b.left),
  top: Math.max(a.top, b.top),
  right: Math.min(a.right, b.right),
  bottom: Math.min(a.bottom, b.bottom),
});

/** How an element clips what it draws. */
interface Clip {
  /** `clip` or `clip-path`: clips the element and everything in it. */
  readonly own: Edges | undefined;
  /** Its padding box, on the axes where `overflow` clips its content. */
  readonly content: Edges | undefined;
  /** The corner radius it clips its content to. */
  readonly r: number;
  readonly position: string;
  /** Positioned or transformed: absolutely positioned content stays inside it. */
  readonly anchors: boolean;
  readonly transformed: boolean;
}

/** `clip-path: inset(…)` as edges, or undefined for anything else. */
function insetOf(value: string, box: LocalBox): Edges | undefined {
  const match = /^inset\(([^)]*)\)/.exec(value);
  const lengths = match?.[1]?.split(' round ')[0]?.trim().split(/\s+/) ?? [];
  const px = (length: string | undefined, of: number) => {
    const parts = /^(-?[\d.]+)(px|%)$/.exec(length ?? '');
    if (!parts) return Number.NaN;
    return parts[2] === '%' ? (Number(parts[1]) / 100) * of : Number(parts[1]);
  };
  const [top, right = top, bottom = top, left = right] = lengths;
  const edges = {
    left: box.left + px(left, box.width),
    top: box.top + px(top, box.height),
    right: box.right - px(right, box.width),
    bottom: box.bottom - px(bottom, box.height),
  };
  return Object.values(edges).every(Number.isFinite) ? edges : undefined;
}

/** `clip: rect(…)`, which applies to absolutely positioned elements. */
function rectOf(value: string, box: LocalBox): Edges | undefined {
  const sides = /^rect\((.*)\)$/.exec(value)?.[1]?.split(/[\s,]+/);
  if (sides?.length !== 4) return undefined;
  const [top, right, bottom, left] = sides.map((side) =>
    side === 'auto' ? undefined : Number.parseFloat(side),
  );
  return {
    left: box.left + (left ?? 0),
    top: box.top + (top ?? 0),
    right: box.left + (right ?? box.width),
    bottom: box.top + (bottom ?? box.height),
  };
}

function clipOf(element: Element, win: Window, origin: LocalBox): Clip {
  const css = win.getComputedStyle(element);
  const position = css.position;
  const transformed = css.transform !== 'none';
  let own: Edges | undefined;
  let content: Edges | undefined;
  const box = () => localBox(element, origin);
  // Other shapes count as the element's box, which they mostly stay inside.
  if (css.clipPath !== 'none') own = insetOf(css.clipPath, box()) ?? box();
  if ((position === 'absolute' || position === 'fixed') && css.clip !== 'auto')
    own = intersect(own ?? unclipped, rectOf(css.clip, box()) ?? unclipped);
  // Overflow clips block, flex, grid and table cell boxes, not inline ones
  // or table rows and groups.
  const x = css.overflowX !== 'visible',
    y = css.overflowY !== 'visible';
  if (
    (x || y) &&
    css.display !== 'inline' &&
    css.display !== 'contents' &&
    !/^table-(row|column|header|footer)/.test(css.display)
  ) {
    const { left, top } = box();
    const padding = {
      left: left + element.clientLeft,
      top: top + element.clientTop,
      right: left + element.clientLeft + element.clientWidth,
      bottom: top + element.clientTop + element.clientHeight,
    };
    // Text cut with an ellipsis ends before the padding.
    if (x && css.textOverflow.includes('ellipsis')) {
      padding.left += parseFloat(css.paddingLeft);
      padding.right -= parseFloat(css.paddingRight);
    }
    content = {
      left: x ? padding.left : unclipped.left,
      top: y ? padding.top : unclipped.top,
      right: x ? padding.right : unclipped.right,
      bottom: y ? padding.bottom : unclipped.bottom,
    };
  }
  return {
    own,
    content,
    r: content
      ? radiusOf(
          css,
          content.right - content.left,
          content.bottom - content.top,
        )
      : 0,
    position,
    anchors: position !== 'static' || transformed,
    transformed,
  };
}

/**
 * The part of `rect` that shows once `from` and its ancestors up to `region`
 * have clipped it, or undefined when less than 2px of it shows either way.
 * getClientRects() and getBoundingClientRect() ignore clipping, so without
 * this a visually hidden header (a 1px box with `overflow: hidden`, `clip`
 * or `clip-path: inset(50%)`) would become a row of marks.
 *
 * With `ownBox`, `rect` is `from`'s own box, which its overflow doesn't clip.
 */
function visiblePart(
  rect: LocalBox,
  from: Element | null,
  region: Element,
  clips: (element: Element) => Clip,
  ownBox = false,
): Edges | undefined {
  let edges: Edges = rect;
  // Absolutely positioned content escapes the overflow of ancestors until
  // the one that contains it (any positioned one; a transformed one for fixed).
  let escaping: string | undefined;
  for (
    let element = from;
    element && element !== region;
    element = element.parentElement
  ) {
    const clip = clips(element);
    if (escaping && (escaping === 'fixed' ? clip.transformed : clip.anchors))
      escaping = undefined;
    if (clip.content && !escaping && !(ownBox && element === from))
      edges = intersect(edges, clip.content);
    if (clip.own) edges = intersect(edges, clip.own);
    if (clip.position === 'absolute' || clip.position === 'fixed')
      escaping = clip.position;
  }
  return edges.right - edges.left >= 2 && edges.bottom - edges.top >= 2
    ? edges
    : undefined;
}

/** Caches each element's clip for one plan. */
function clipCache(
  region: Element,
  origin: LocalBox,
): (element: Element) => Clip {
  const win = region.ownerDocument.defaultView;
  const cache = new Map<Element, Clip>();
  const none: Clip = {
    own: undefined,
    content: undefined,
    r: 0,
    position: 'static',
    anchors: false,
    transformed: false,
  };
  return (element) => {
    let clip = cache.get(element);
    if (!clip) {
      clip = win ? clipOf(element, win, origin) : none;
      cache.set(element, clip);
    }
    return clip;
  };
}

/**
 * Still hidden in the frame its region shows it, as it animates every change:
 * shadcn/ui's buttons have `transition: all`.
 */
function appearing(element: Element): boolean {
  for (
    let up: Element | null = element;
    up && up.localName !== 'dotquilt-region';
    up = up.parentElement
  )
    if (
      up
        .getAnimations?.()
        .some((it) => (it as CSSTransition).transitionProperty === 'visibility')
    )
      return true;
  return false;
}

/**
 * Folded away, as the answer of a closed `<details>` is: it has a box all the
 * same. An element with `display: contents` has none, but what it holds does.
 * Or a control that shows on hover: other things you can't see yet, such as a
 * photo or a card, may be fading in.
 */
function folded(node: Node): boolean {
  if (node instanceof Element)
    return (
      node.checkVisibility?.({
        opacityProperty: node.matches('button,[role=button]'),
        visibilityProperty:
          node.matches('button,[role=button],a') && !appearing(node),
      }) === false && getComputedStyle(node).display !== 'contents'
    );
  const parent = node.parentElement;
  return (
    !!parent &&
    (parent.matches('details:not([open])') ||
      getComputedStyle(parent).contentVisibility === 'hidden')
  );
}

/** `root` and everything in it you can see, without the subtrees in `skip`. */
function* walk(root: Node, skip: ReadonlySet<Node>): Generator<Node> {
  if (skip.has(root) || folded(root)) return;
  yield root;
  const walker = root.ownerDocument?.createTreeWalker(
    root,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    (node) =>
      skip.has(node) || folded(node)
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT,
  );
  while (walker?.nextNode()) yield walker.currentNode;
}

/**
 * Whether text stands beside two or more lines of other text, as a drop cap
 * does. It is a shape of its own then, or it would join those lines into one.
 */
function besideLines(rect: Edges, rects: readonly Edges[]): boolean {
  const height = rect.bottom - rect.top;
  const lines = rects.filter((line) => {
    const tall = line.bottom - line.top;
    return (
      height >= 1.5 * tall &&
      Math.min(rect.bottom, line.bottom) - Math.max(rect.top, line.top) >=
        0.5 * tall &&
      Math.max(line.left - rect.right, rect.left - line.right) <= 0.6 * height
    );
  });
  // One line below another: their boxes overlap a little when they are tight.
  return lines.some((above) =>
    lines.some(
      (below) => below.top >= above.bottom - 0.3 * (above.bottom - above.top),
    ),
  );
}

/** Lines of text, as runs of words that sit together, in reading order. */
function textRuns(
  nodes: readonly Node[],
  origin: LocalBox,
  region: Element,
  clips: (element: Element) => Clip,
  skip: ReadonlySet<Node>,
): Box[] {
  const doc = nodes[0]?.ownerDocument;
  if (!doc) return [];
  const rects: (Edges & { lead: number; words: string })[] = [];
  const range = doc.createRange();
  // More than fits on a screen: the rest needs no marks.
  const full = () => rects.length > 600;
  const collect = (text: Text) => {
    if (!/\S/.test(text.data) || full()) return;
    const parent = text.parentElement;
    if (
      parent?.closest('[aria-hidden=true] svg, script, style, textarea, select')
    )
      return;
    let css: CSSStyleDeclaration | undefined;
    const add = () => {
      for (const rect of range.getClientRects()) {
        if (full()) return;
        const shown = visiblePart(
          localRect(rect, origin),
          parent,
          region,
          clips,
        );
        if (!shown) continue;
        css ??= parent ? getComputedStyle(parent) : undefined;
        // NaN for `normal`.
        const lead = Number.parseFloat(css?.lineHeight ?? '');
        rects.push({ ...shown, lead: lead || rect.height, words: text.data });
      }
    };
    // Code keeps its indents, and a line's box includes them: the marks don't.
    if (parent && /^[ \t]+\S/m.test(text.data)) {
      css = getComputedStyle(parent);
      if (/^(pre|pre-wrap|break-spaces)$/.test(css.whiteSpace)) {
        for (const { 0: line, index } of text.data.matchAll(/\S.*/g)) {
          if (full()) return;
          range.setStart(text, index);
          range.setEnd(text, index + line.length);
          add();
        }
        return;
      }
    }
    range.selectNodeContents(text);
    add();
  };
  for (const node of nodes) {
    if (node instanceof Text) collect(node);
    else
      for (const text of walk(node, skip))
        if (text instanceof Text) collect(text);
  }
  rects.sort(
    (a, b) =>
      Math.round((a.top + a.bottom) / 8) - Math.round((b.top + b.bottom) / 8) ||
      a.left - b.left,
  );
  const runs: {
    l: number;
    t: number;
    r: number;
    b: number;
    lead: number;
    alone: boolean;
    pieces: Box[];
    words: string;
  }[] = [];
  for (const rect of rects) {
    const height = rect.bottom - rect.top;
    const alone = besideLines(rect, rects);
    const piece: Box = {
      x: rect.left - origin.left,
      y: rect.top - origin.top,
      w: rect.right - rect.left,
      h: height,
      r: 0,
      lead: rect.lead,
    };
    const run = runs.find(
      (run) =>
        !alone &&
        !run.alone &&
        Math.min(run.b, rect.bottom) - Math.max(run.t, rect.top) >=
          0.5 * Math.min(run.b - run.t, height) &&
        rect.left - run.r <= 0.6 * height &&
        // Text cut with an ellipsis has two boxes, one over the other.
        run.l - rect.right <= 0.6 * height,
    );
    if (run) {
      const last = run.pieces.at(-1);
      // A large figure and a small note, or a gap wider than a space.
      if (
        last &&
        (Math.max(last.h, height) > 1.6 * Math.min(last.h, height) ||
          piece.x - last.x - last.w > 0.4 * height)
      )
        run.pieces.push(piece);
      else if (last) {
        const x = Math.min(last.x, piece.x),
          y = Math.min(last.y, piece.y);
        run.pieces[run.pieces.length - 1] = {
          ...last,
          x,
          y,
          w: Math.max(last.x + last.w, piece.x + piece.w) - x,
          h: Math.max(last.y + last.h, piece.y + piece.h) - y,
        };
      }
      run.l = Math.min(run.l, rect.left);
      run.r = Math.max(run.r, rect.right);
      run.t = Math.min(run.t, rect.top);
      run.b = Math.max(run.b, rect.bottom);
      run.lead = Math.max(run.lead, rect.lead);
    } else
      runs.push({
        l: rect.left,
        t: rect.top,
        r: rect.right,
        b: rect.bottom,
        lead: alone ? height : rect.lead,
        alone,
        pieces: [piece],
        words: rect.words.trim(),
      });
  }
  return runs.slice(0, 240).map((run) => ({
    x: run.l - origin.left,
    y: run.t - origin.top,
    w: run.r - run.l,
    h: run.b - run.t,
    r: 0,
    lead: run.lead,
    pieces: run.pieces,
    words: run.words,
  }));
}

/** Big enough to become: a picture or badge, or a thin bar such as progress. */
const sizable = (width: number, height: number) =>
  width >= 12 && (height >= 12 || (height >= 4 && width >= 8 * height));

/** Images, avatars, badges: boxes in the content a block or circle can become. */
function contentBoxes(
  nodes: readonly Node[],
  origin: LocalBox,
  area: number,
  region: Element,
  clips: (element: Element) => Clip,
  skip: ReadonlySet<Node>,
  blocks: readonly Box[],
): Atom[] {
  const win = nodes[0]?.ownerDocument?.defaultView;
  if (!win) return [];
  const atoms: Atom[] = [];
  let seen = 0;
  for (const node of nodes) {
    for (const element of walk(node, skip)) {
      if (!(element instanceof Element)) continue;
      if (++seen > 1200) return atoms;
      if (element.parentElement?.closest('svg')) continue;
      const rect = localBox(element, origin);
      if (!sizable(rect.width, rect.height)) continue;
      // A container around most of the content is not a shape to become.
      // A field is one, as an input is: what it holds is not the page's text.
      const text =
        !element.matches('textarea,select') &&
        /\S/.test(element.textContent ?? '');
      if (
        text &&
        rect.width * rect.height > 0.6 * area &&
        // Unless a block stands for all of it: a picture with words on top.
        !blocks.some(
          ({ x, y, w, h }) =>
            Math.abs(rect.left - origin.left - x) +
              Math.abs(rect.top - origin.top - y) +
              Math.abs(rect.width - w) +
              Math.abs(rect.height - h) <
            0.15 * (w + h),
        )
      )
        continue;
      const css = win.getComputedStyle(element);
      if (
        !element.matches('img,svg,video,canvas,iframe,object') &&
        // Checkboxes and sliders paint themselves. A switch may hide its own.
        !(element.matches('input,progress,meter') && css.opacity !== '0') &&
        !visual(css)
      )
        continue;
      const shown = visiblePart(rect, element, region, clips, true);
      if (!shown) continue;
      const width = shown.right - shown.left,
        height = shown.bottom - shown.top;
      if (!sizable(width, height)) continue;
      let r = radiusOf(css, width, height);
      // An avatar is often a square picture that a round box around it clips.
      for (
        let up = element.parentElement;
        up && up !== region;
        up = up.parentElement
      ) {
        const { content, r: corner } = clips(up);
        if (
          content &&
          Math.abs(content.right - content.left - width) < 2 &&
          Math.abs(content.bottom - content.top - height) < 2
        )
          r = Math.max(r, corner);
        else if (corner) break;
      }
      const box: Box = {
        x: shown.left - origin.left,
        y: shown.top - origin.top,
        w: width,
        h: height,
        r,
      };
      atoms.push({
        element,
        kind: round(box) ? 'round' : 'box',
        box,
        text,
      });
    }
  }
  return atoms;
}

/**
 * As many rows of marks as cover a line of text's letters: two for body text,
 * up to five for large figures. Above two they stay one pitch short of the
 * line height, so two lines of a heading never read as one block. The same
 * count as SkeletonText's `fit="text"` (`rowsHeight` in marks.ts).
 */
function textRows({ h, lead = h }: Box, pitch: number): number {
  const letters = Math.round(h / pitch),
    room = Math.max(2, Math.round(lead / pitch - 1));
  return Math.max(1, Math.min(5, letters, room));
}

/** Destination marks for an atom, laid out at the part's pitch. */
function layout(atom: Atom, part: Part): { x: number; y: number }[] {
  const { box } = atom,
    pitch = part.pitch,
    r = part.radius;
  const points: { x: number; y: number }[] = [];
  const across = (width: number, rows: number, top: number) => {
    const count = Math.max(1, Math.floor((width - 2 * r) / pitch) + 1);
    const step = count > 1 ? (width - 2 * r) / (count - 1) : 0;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < count; i++)
        points.push({
          x: box.x + r + (count > 1 ? i * step : (width - 2 * r) / 2),
          y: top + j * pitch,
        });
  };
  if (atom.kind === 'run') {
    const rows = textRows(box, pitch);
    across(box.w, rows, box.y + box.h / 2 - ((rows - 1) * pitch) / 2);
    return points;
  }
  if (atom.kind === 'round') {
    // The same dots a SkeletonCircle of this size draws (`circlePitch`), so an
    // avatar's marks stay round on the way.
    const d = Math.min(box.w, box.h),
      tighter = (across: number, room: number) =>
        across * pitch > d ? pitch : (d - 2 * r) / room,
      p = Math.max(
        1,
        Math.floor(Math.min(pitch, d / 5, tighter(6, 5.84), tighter(8, 7.63))),
      ),
      n = Math.max(1, Math.floor(d / p)),
      [cx, cy] = centre(box);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const x = cx + (i - (n - 1) / 2) * p,
          y = cy + (j - (n - 1) / 2) * p;
        if (inside(box, x, y, -Math.min(r, d / 20))) points.push({ x, y });
      }
    return points;
  }
  // Two rows in a pill, such as a switch, would lose half their marks.
  const kept = (x: number, y: number, rows: number) =>
    rows < 3 || inside(box, x, y, r * 0.15);
  // A block that keeps its size keeps every mark where it is. Browsers round
  // the grid in their own ways, so its marks are the only exact answer.
  const from = part.box;
  if (
    part.kind !== 'round' &&
    Math.abs(box.w - from.w) < 0.5 &&
    Math.abs(box.h - from.h) < 0.5
  ) {
    for (const seed of part.seeds) {
      const x = seed.x + box.x - from.x,
        y = seed.y + box.y - from.y;
      if (kept(x, y, box.h / pitch)) points.push({ x, y });
    }
    return points;
  }
  // Otherwise the grid a SkeletonBlock of this size draws (`dotGrid`), so boxes
  // side by side stay apart.
  const axis = (length: number) => {
    const tile = Math.min(pitch, length, Math.max(length / 3, r * 3.16)),
      count = Math.max(1, Math.floor(length / tile + 1e-6));
    return Array.from({ length: count }, (_, i) =>
      count > 1 ? tile / 2 + (i * (length - tile)) / (count - 1) : length / 2,
    );
  };
  const rows = axis(box.h);
  for (const y of rows)
    for (const x of axis(box.w))
      if (kept(box.x + x, box.y + y, rows.length))
        points.push({ x: box.x + x, y: box.y + y });
  return points;
}

const distance = (a: Box, b: Box) => {
  const [ax0, ay0] = centre(a),
    [bx0, by0] = centre(b);
  return Math.hypot(ax0 - bx0, ay0 - by0);
};

/** Pairs each item of `from` with at most one of `to`, cheapest first. */
function pair<A, B>(
  from: readonly A[],
  to: readonly B[],
  cost: (a: A, b: B) => number,
): Map<A, B> {
  const options = from.flatMap((a) => to.map((b) => ({ a, b, c: cost(a, b) })));
  options.sort((x, y) => x.c - y.c);
  const pairs = new Map<A, B>(),
    taken = new Set<B>();
  for (const { a, b, c } of options)
    if (Number.isFinite(c) && !pairs.has(a) && !taken.has(b)) {
      pairs.set(a, b);
      taken.add(b);
    }
  return pairs;
}

/** Boxes under one another from top to bottom, or undefined if any overlap. */
function stacked<T>(items: readonly T[], boxOf: (item: T) => Box) {
  const sorted = [...items].sort((a, b) => boxOf(a).y - boxOf(b).y);
  return sorted.every((item, i) => {
    const above = sorted[i - 1],
      box = boxOf(item);
    return !above || centre(box)[1] > boxOf(above).y + boxOf(above).h;
  })
    ? sorted
    : undefined;
}

/**
 * Pairs two columns without ever crossing: every item of the shorter one gets
 * its cheapest partner that keeps the order.
 */
function pairInOrder<A, B>(
  from: readonly A[],
  to: readonly B[],
  cost: (a: A, b: B) => number,
): Map<A, B> {
  if (from.length > to.length)
    return new Map(
      [...pairInOrder(to, from, (b, a) => cost(a, b))].map(([b, a]) => [a, b]),
    );
  // The cheapest way to place the items so far among the first ones of `to`.
  interface Way {
    readonly cost: number;
    readonly pairs: readonly (readonly [A, B])[];
  }
  let ways: (Way | undefined)[] = [undefined, ...to].map(() => ({
    cost: 0,
    pairs: [],
  }));
  for (const a of from) {
    let best: Way | undefined;
    ways = ways.map((_, j) => {
      const before = ways[j - 1],
        b = to[j - 1];
      if (before && b) {
        const next = before.cost + cost(a, b);
        if (!best || next < best.cost)
          best = { cost: next, pairs: [...before.pairs, [a, b]] };
      }
      return best;
    });
  }
  return new Map(ways.at(-1)?.pairs);
}

/** A card or bubble that grows into the content's own. */
interface Shell {
  /** The placeholder item it is the card of: its marks move with it. */
  readonly item: Element;
  readonly element: HTMLElement;
  readonly target: HTMLElement;
  readonly from: Box;
  readonly to: Box;
}
/** A real item no placeholder stood for: its card and marks, in its place. */
interface Ghost {
  readonly box: Box;
  /** The card itself, if you can see one. */
  readonly shell: HTMLElement | undefined;
  readonly marks: readonly Travel[];
}
export interface MorphPlan {
  readonly travels: readonly Travel[];
  readonly width: number;
  readonly height: number;
  readonly rtl: boolean;
  readonly shells: readonly Shell[];
  /** Loaders the overlay draws; the others keep their own marks. */
  readonly drawn: readonly HTMLElement[];
  /** Blocks that keep their own marks, as there are too many to move. */
  readonly kept: readonly {
    host: HTMLElement;
    surface: HTMLElement;
    order: number;
    /** How far it goes, in one piece, to a picture of its size. */
    by: readonly [x: number, y: number];
  }[];
  /** Placeholder items with no real item, which fade where they are. */
  readonly spare: readonly HTMLElement[];
  readonly ghosts: readonly Ghost[];
  /** A list gave way to something else, such as an empty state. */
  readonly replaced: boolean;
}

/**
 * A placeholder's marks: chart and table hand over what they painted;
 * skeletons and TypingDots are read from where their CSS draws them.
 */
function partsOf(participant: HTMLElement, origin: LocalBox): readonly Part[] {
  if (morphMarks in participant)
    return (participant as HTMLElement & MarkSource)[morphMarks](origin);
  if (participant.localName === 'dotquilt-typing-dots')
    return typingPart(participant, origin);
  if (participant.localName.startsWith('dotquilt-skeleton-'))
    return skeletonParts(participant, origin);
  return [];
}

/** The marks of `parts` inside `shown`, which an ancestor's overflow leaves. */
function cropped(
  parts: readonly Part[],
  shown: Edges | undefined,
  origin: LocalBox,
): readonly Part[] {
  if (!shown) return [];
  const x = shown.left - origin.left,
    y = shown.top - origin.top,
    view = {
      x,
      y,
      w: shown.right - shown.left,
      h: shown.bottom - shown.top,
      r: 0,
    };
  return parts.flatMap((part) => {
    const { box } = part;
    const seeds = part.seeds.filter((seed) =>
      inside(view, seed.x, seed.y, -0.4 * seed.r),
    );
    if (seeds.length === part.seeds.length) return part;
    if (!seeds.length) return [];
    const left = Math.max(box.x, x),
      top = Math.max(box.y, y);
    return {
      ...part,
      seeds,
      box: {
        ...box,
        x: left,
        y: top,
        w: Math.min(box.x + box.w, x + view.w) - left,
        h: Math.min(box.y + box.h, y + view.h) - top,
      },
    };
  });
}

/** What becomes what: the marks of `parts` and the shapes they turn into. */
interface Group {
  /** The placeholder card these marks are in. */
  readonly card?: Element | undefined;
  readonly parts: readonly Part[];
  readonly runs: readonly Box[];
  readonly boxes: readonly Atom[];
}
interface Job {
  readonly part: Part;
  readonly atom: Atom;
  /** It had no line of its own, so it shares its nearest part. */
  readonly shared?: boolean;
}

/**
 * How far apart two thin bars are. A label of another length beside one moves
 * its middle, so along the row a quarter of its width doesn't count.
 */
const offset = (a: Box, b: Box) => {
  const [ax0, ay0] = centre(a),
    [bx0, by0] = centre(b);
  return Math.hypot(
    Math.max(0, Math.abs(ax0 - bx0) - Math.max(a.w, b.w) / 4),
    ay0 - by0,
  );
};

/** How far apart two boxes are, edge to edge, along the farther axis. */
const gap = (a: Box, b: Box) =>
  Math.max(a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h);

/**
 * What is left of a line of text beside a shape with marks of its own, such as
 * the name before a tag: nothing of it when the shape holds the whole line.
 */
function beside(run: Box, shape: Box): Box[] {
  const middle = run.y + run.h / 2,
    end = run.x + run.w,
    shapeEnd = shape.x + shape.w;
  if (
    middle < shape.y ||
    middle > shape.y + shape.h ||
    end <= shape.x ||
    run.x >= shapeEnd
  )
    return [run];
  const space = run.h / 4;
  return [
    { ...run, w: shape.x - space - run.x },
    { ...run, x: shapeEnd + space, w: end - shapeEnd - space },
  ].filter(({ w }) => w > run.h / 2);
}

/**
 * Gives every shape and line in one group a part of the placeholder. `covers`
 * are panels on top of other shapes: their words are not on those shapes.
 */
function match(
  { parts, runs: whole, boxes }: Group,
  covers: readonly Atom[],
): Job[] {
  // Blocks and circles become the content's boxes: a circle prefers a round
  // one, and a box much bigger or smaller than the block is not its match.
  // A block too thin to tell from a line is one too, such as a tag, a checkbox
  // or a slider, when a box is there in its place. So is a line, when the box
  // has no text and no words are nearer.
  const ratioOf = (part: Part, atom: Atom) =>
    (atom.box.w * atom.box.h) / (part.box.w * part.box.h);
  const edge = (boxes: readonly Box[], key: 'x' | 'y') =>
    boxes.length ? Math.min(...boxes.map((box) => box[key])) : 0;
  // Each real row a little taller than its placeholder moves the next one
  // further down, so "in its place" is measured from the top of the item too.
  const down =
    edge([...whole, ...boxes.map((atom) => atom.box)], 'y') -
    edge(
      parts.map((part) => part.box),
      'y',
    );
  // A figure and its note are one line, unless two lines wait side by side.
  const runs = whole.flatMap((run) => {
    const { pieces = [] } = run;
    if (pieces.length < 2) return [run];
    let end = Number.NEGATIVE_INFINITY;
    const level = parts
      .filter(({ kind, box }) => {
        const by = centre(box)[1] - centre(run)[1];
        return (
          kind === 'row' &&
          Math.min(Math.abs(by), Math.abs(by + down)) < run.h / 2
        );
      })
      .sort((a, b) => a.box.x - b.box.x)
      .filter(({ box }) => {
        if (box.x < end) return false;
        end = box.x + box.w;
        return true;
      });
    return level.length < pieces.length ? [run] : pieces;
  });
  const off = ({ box }: Part, to: Box) =>
    Math.min(offset(box, to), offset({ ...box, y: box.y + down }, to));
  const shapes = parts.filter(
    (part) =>
      part.kind !== 'row' ||
      boxes.some(
        (atom) =>
          off(part, atom.box) < 16 &&
          Math.abs(Math.log(ratioOf(part, atom))) < 1 &&
          (part.block ||
            (!atom.text &&
              !runs.some((run) => off(part, run) < off(part, atom.box)))),
      ),
  );
  const shapePairs = pair(shapes, boxes, (part, atom) => {
    const ratio = ratioOf(part, atom);
    if (ratio < 0.12 || ratio > 8) return Number.POSITIVE_INFINITY;
    // An avatar never stretches into a tag: its dense marks would fill it.
    if (part.kind === 'round' && atom.text && atom.box.w > 2.5 * atom.box.h)
      return Number.POSITIVE_INFINITY;
    const mismatch = (part.kind === 'round') !== (atom.kind === 'round');
    return (
      distance(part.box, atom.box) +
      Math.abs(Math.log(ratio)) * 40 +
      (mismatch ? 120 : 0)
    );
  });
  const covered = [...shapePairs.values()];
  const free = runs
    .flatMap((run) => {
      const panel = covers.find(({ box }) => inside(box, ...centre(run)));
      return covered
        .filter((shape) => !panel || !lies(panel, shape))
        .reduce(
          (pieces, { box }) => pieces.flatMap((it) => beside(it, box)),
          [run],
        );
    })
    .map((box): Atom => ({ kind: 'run', box }));
  // A block may stand for a figure or a heading: about as tall, in its place.
  // Otherwise a spare line would take the figure, and the block fade under it.
  for (const part of shapes) {
    if (part.kind !== 'box' || shapePairs.has(part)) continue;
    const { x, y, w, h } = part.box;
    const at = free.findIndex(
      ({ box: { lead, ...run } }) =>
        h > 0.6 * run.h &&
        h < 1.8 * (lead ?? run.h) &&
        run.x < x + w &&
        x < run.x + run.w &&
        Math.min(
          Math.abs(y + h / 2 - run.y - run.h / 2),
          Math.abs(y + down + h / 2 - run.y - run.h / 2),
        ) <
          h / 2,
    );
    const [atom] = at < 0 ? [] : free.splice(at, 1);
    if (atom) shapePairs.set(part, atom);
  }
  // Lines become text lines: the nearest in height first, then along the line.
  // The two blocks are aligned first, so a placeholder that sits lower or
  // further in than its content still pairs its lines in reading order.
  const rows = parts.filter(
    (part) => part.kind === 'row' && !shapePairs.has(part),
  );
  const lines = free.map((atom) => atom.box),
    marks = rows.map((part) => part.box);
  const dx = edge(lines, 'x') - edge(marks, 'x'),
    dy = edge(lines, 'y') - edge(marks, 'y');
  const cost = (part: Part, atom: Atom) => {
    const [, py] = centre(part.box),
      [, ay0] = centre(atom.box);
    return (
      Math.abs(py + dy - ay0) + 0.4 * Math.abs(part.box.x + dx - atom.box.x)
    );
  };
  // Lines in one column, such as a heading and a paragraph, never cross.
  const column = stacked(rows, (part) => part.box),
    text = stacked(free, (atom) => atom.box);
  const rowPairs =
    column && text ? pairInOrder(column, text, cost) : pair(rows, free, cost);

  // Every destination gets a source part: its pair, or the nearest part.
  const jobs: Job[] = [];
  for (const [part, atom] of shapePairs) jobs.push({ part, atom });
  for (const [part, atom] of rowPairs) jobs.push({ part, atom });
  const paired = new Set([...rowPairs.values()]);
  const sources = parts.filter((part) => !shapePairs.has(part));
  for (const atom of free) {
    if (paired.has(atom) || !parts.length) continue;
    const nearest = (sources.length ? sources : parts).reduce((best, part) =>
      gap(part.box, atom.box) < gap(best.box, atom.box) ? part : best,
    );
    jobs.push({ part: nearest, atom, shared: true });
  }
  return jobs;
}

/** The table a placeholder is, when it is nothing else. */
const tableLoader = (participants: readonly HTMLElement[]) =>
  participants.length === 1 &&
  participants[0]?.localName === 'dotquilt-table-loader'
    ? participants[0]
    : undefined;

/** A real table's rows you can see, header first, without tables in tables. */
const tableRows = (
  elements: readonly Element[],
  shown: (element: Element) => boolean,
): Element[] =>
  elements
    .flatMap((element) => [...element.querySelectorAll('tr,[role=row]')])
    .filter(
      (row) => !row.parentElement?.closest('tr,[role=row]') && shown(row),
    );

/** A table loader's parts, row by row from the top. */
function byRow(parts: readonly Part[]): Part[][] {
  const rows: Part[][] = [];
  const middle = (part: Part) => part.box.y + part.box.h / 2;
  for (const part of [...parts].sort((a, b) => middle(a) - middle(b))) {
    const row = rows.at(-1),
      first = row?.[0];
    if (row && first && middle(part) - middle(first) < first.pitch)
      row.push(part);
    else rows.push([part]);
  }
  return rows;
}

/**
 * The first element, down a chain of only children, that you can see. A child
 * beside words, such as a step's number before its label, is not one.
 */
function shellOf(element: Element | undefined): HTMLElement | undefined {
  const win = element?.ownerDocument.defaultView;
  for (let depth = 0; element && win && depth < 4; depth++) {
    if (element.localName.startsWith('dotquilt-')) return undefined;
    if (visual(win.getComputedStyle(element))) return element as HTMLElement;
    const child: Element | undefined = element.children[0];
    element =
      element.children.length === 1 &&
      element.textContent?.trim() === child?.textContent?.trim()
        ? child
        : undefined;
  }
  return undefined;
}

const isChart = (participant: Element) =>
  participant.localName === 'dotquilt-chart-loader';

/**
 * Reads the placeholder and the content and decides where every mark goes.
 * With `light`, blocks keep their own marks inside their card instead of
 * sending each one to its place, for lists with too many to draw.
 */
export function planMorph(
  region: HTMLElement,
  participants: readonly HTMLElement[],
  light = false,
): MorphPlan {
  const origin = hostBox(region);
  const win = region.ownerDocument.defaultView;
  const nodes = contentNodes(region);
  const boxOf = (element: Element) => localBox(element, origin);
  const place = (element: Element) => relative(boxOf(element), origin);
  // Only what is on screen, or about to be, takes part: a list can be long.
  const width = origin.width,
    reach = ((win?.innerHeight ?? 0) + 200) / origin.scaleY - origin.top,
    height = Math.max(1, Math.min(origin.height, Math.max(reach, 400)));
  const near = (box: Box) => box.y < height;

  const roots = [
    ...region.querySelectorAll<HTMLElement>(':scope > [slot=placeholder]'),
  ];
  const elements = nodes.filter((node) => node instanceof Element);
  let list = listItems(roots, elements, participants, boxOf, shellOf);
  const clips = clipCache(region, origin);
  const picture = 'dotquilt-skeleton-block,dotquilt-skeleton-circle';
  // Lines that aren't a list on the other side are a paragraph, not items, and
  // so are rows with a picture, or two buttons, unless a message took their
  // place.
  if (
    list &&
    !list.to.length &&
    !shellOf(list.from[0]) &&
    !(
      list.from.every(
        (item) => item.matches(picture) || item.querySelector(picture),
      ) &&
      textRuns(nodes, origin, region, clips, new Set()).length <
        list.from.length
    )
  )
    list = undefined;
  // Words the placeholder already shows, such as a field's label, stay put.
  const said = textRuns(roots, origin, region, clips, new Set(participants));
  // A table's headings too, when its columns take other widths with the data.
  const same = (a: Box, b: Box) =>
    Math.abs(a.y - b.y) + Math.abs(a.w - b.w) < 3 &&
    Math.abs(a.x - b.x) < (Math.abs(a.w - b.w) < 0.5 ? 80 : 3);
  // The same words may also move down, as a label does under a longer name.
  const shownBefore = (run: Box) =>
    said.some(
      (other) =>
        same(run, other) ||
        (run.words === other.words &&
          Math.abs(run.w - other.w) < 0.5 &&
          Math.abs(run.x - other.x) < 80 &&
          Math.abs(run.y - other.y) < 80),
    );
  // So does a button or a logo it shows, but not a frame around a loader.
  const framed = contentBoxes(
    roots,
    origin,
    Number.POSITIVE_INFINITY,
    region,
    clips,
    new Set(participants),
    [],
  );
  const frames = framed.filter(({ element }) =>
    participants.some((loader) => element?.contains(loader)),
  );
  const shapes = framed.filter((shape) => !frames.includes(shape));
  // A panel with loaders of its own, on top of another, such as a list on a map.
  const panels = frames.filter(
    ({ element }) =>
      element &&
      opaque(element) &&
      participants.some((loader) => follows(element, loader)),
  );
  const stays = (box: Box) =>
    shapes.some(
      ({ box: other }) => same(box, other) && Math.abs(box.h - other.h) < 3,
    );
  // A table loader is one element, so its rows pair by where they are drawn.
  const table = list ? undefined : tableLoader(participants);
  const rows = table
    ? tableRows(
        elements,
        (row) => !!visiblePart(boxOf(row), row, region, clips, true),
      ).filter((row) => {
        // Headings the placeholder shows itself are no row of the loader's.
        const words = said.length
          ? textRuns([row], origin, region, clips, new Set())
          : [];
        return !words.length || !words.every(shownBefore);
      })
    : [];
  // A carousel's next cards are there, past its edge, and draw nothing.
  const partsIn = (participant: HTMLElement) =>
    cropped(
      partsOf(participant, origin),
      visiblePart(boxOf(participant), participant, region, clips, true),
      origin,
    ).flatMap((part) => {
      const seeds = part.seeds.filter(
        ({ x, y }) =>
          !panels.some(
            ({ element, box }) =>
              element &&
              follows(element, participant) &&
              inside(box, x, y, part.radius),
          ),
      );
      return seeds.length ? { ...part, seeds } : [];
    });
  const loaderRows = table ? byRow(partsIn(table)) : [];
  const drawnRows = rows.length ? loaderRows : [];
  const real = list?.to ?? rows;
  const count = list?.paired ?? Math.min(drawnRows.length, real.length);
  const far = new Set<Node>(real.filter((item) => !near(place(item))));

  const area = Math.max(1, width * origin.height);
  // A chart's dots stay until the real chart wipes in over them, and go along
  // when a longer text pushes it down. Nothing in its place, such as a bar or
  // an axis label, asks for marks.
  const taken: Element[] = [];
  const charts = participants.filter(isChart).map((chart) => {
    const index = list?.from.findIndex((item) => item.contains(chart)) ?? -1;
    const from = place(chart);
    let to = from,
      found: Element | undefined,
      best = 0.25 * (from.w + from.h);
    for (const element of list?.to[index] ? [list.to[index]] : elements)
      for (const other of [
        element,
        ...element.querySelectorAll('*:not(svg *)'),
      ]) {
        const box = place(other),
          off =
            Math.abs(box.w - from.w) +
            Math.abs(box.h - from.h) +
            Math.abs(box.x - from.x) +
            Math.abs(box.y - from.y) / 4;
        if (off >= best || taken.some((was) => was.contains(other))) continue;
        best = off;
        to = box;
        found = other;
      }
    if (found) taken.push(found);
    return { chart, card: list?.from[index], from, to };
  });
  const open = (box: Box) =>
    near(box) && !charts.some(({ to }) => inside(to, ...centre(box), 0));
  const runs = textRuns(nodes, origin, region, clips, far).filter(open);
  const boxes = contentBoxes(
    nodes,
    origin,
    area,
    region,
    clips,
    far,
    participants
      .filter((other) => other.localName === 'dotquilt-skeleton-block')
      .map(place),
  ).filter((atom) => open(atom.box) && !stays(atom.box));

  // The panels of the content, when the placeholder has one too: what they cover
  // stays empty.
  const covers = panels.length
    ? boxes.filter(({ element, text }) => text && element && opaque(element))
    : [];

  // Fewer lines than the table had rows: a message took its place.
  const emptied = !!table && !rows.length && runs.length < loaderRows.length;
  const spare = (list?.from.slice(count) ?? []) as HTMLElement[];

  // Each pair of items is a group of its own, and so is whatever is left.
  const drawn = participants.filter(
    (participant) =>
      !spare.some((item) => item.contains(participant)) &&
      !(
        light &&
        (isChart(participant) ||
          participant.localName === 'dotquilt-skeleton-block')
      ),
  );
  // A block with too many marks to send one by one still goes to its picture.
  const moved = pair(
    participants.filter(
      (participant) =>
        !drawn.includes(participant) &&
        participant.localName === 'dotquilt-skeleton-block',
    ),
    boxes,
    (block, { box }) => {
      const from = place(block);
      return Math.abs(box.w - from.w) < 0.1 * from.w &&
        Math.abs(box.h - from.h) < 0.1 * from.h
        ? distance(from, box)
        : Number.POSITIVE_INFINITY;
    },
  );
  const reached = new Set(moved.values());
  const partsBy = new Map(
    drawn.map((participant) => [participant, partsIn(participant)]),
  );
  // Words on such a picture, a tag for one, get no marks unless a line of the
  // placeholder is on it too: the nearest would cross the whole picture.
  const onPicture = (box: Box) => {
    for (const [block, { box: picture }] of moved) {
      const from = place(block);
      if (
        inside(picture, ...centre(box), 0) &&
        ![...partsBy.values()]
          .flat()
          .some((part) => inside(from, ...centre(part.box), 0))
      )
        return true;
    }
    return false;
  };
  const spots = real.map((item) => ({ item, box: place(item) }));
  // The smallest one it is in: a board's column holds its cards.
  const holder = (box: Box) =>
    spots.reduce((best, { box: spot }, i) => {
      if (!near(spot) || !inside(spot, ...centre(box), 1)) return best;
      const other = spots[best]?.box;
      return other && other.w * other.h <= spot.w * spot.h ? best : i;
    }, -1);
  const groups = spots.map((): { runs: Box[]; boxes: Atom[] } => ({
    runs: [],
    boxes: [],
  }));
  const rest = { runs: [] as Box[], boxes: [] as Atom[] };
  for (const run of runs)
    if (!shownBefore(run) && !onPicture(run))
      (groups[holder(run)] ?? rest).runs.push(run);
  for (const atom of boxes) {
    if (reached.has(atom) || onPicture(atom.box)) continue;
    const index = holder(atom.box),
      spot = spots[index];
    // The item's own card is its shell, not a shape inside it.
    const own =
      spot &&
      atom.text &&
      atom.box.w * atom.box.h > 0.6 * spot.box.w * spot.box.h;
    const block =
      index < count && list?.from[index]?.localName.startsWith('dotquilt-');
    if (!own || block) (groups[index] ?? rest).boxes.push(atom);
  }
  const plans: Group[] = [];
  const loose = new Set(drawn.filter((participant) => !isChart(participant)));
  for (let i = 0; i < count; i++) {
    const item = list?.from[i],
      row = drawnRows[i],
      group = groups[i];
    if (group && row) plans.push({ parts: row, ...group });
    if (!item || !group) continue;
    const inItem = [...loose].filter((participant) =>
      item.contains(participant),
    );
    for (const participant of inItem) loose.delete(participant);
    plans.push({
      card: item,
      parts: inItem.flatMap((participant) => partsBy.get(participant) ?? []),
      ...group,
    });
  }
  if (drawnRows.length || emptied) loose.clear();
  plans.push({
    card: list ? undefined : roots[0],
    parts: [...loose].flatMap((participant) => partsBy.get(participant) ?? []),
    ...rest,
  });

  // Right-to-left text reads, and so wipes, from the right edge.
  const rtl = win?.getComputedStyle(region).direction === 'rtl';
  const along = (x: number, y: number) => front(rtl ? width - x : x, y);
  const span = Math.max(1, front(width, height));
  const used = new Set<Seed>();
  const travels: Travel[] = [];
  // A long text has hundreds of marks for hundreds of places, so whole rows
  // that are too far away are skipped.
  const seedRows = new Map<Part, Map<number, Seed[]>>();
  const nearestSeed = (part: Part, x: number, y: number) => {
    let rows = seedRows.get(part);
    if (!rows) {
      rows = new Map();
      seedRows.set(part, rows);
      for (const seed of part.seeds) {
        const row = rows.get(seed.y);
        if (row) row.push(seed);
        else rows.set(seed.y, [seed]);
      }
    }
    let best = part.seeds[0] as Seed,
      d = Number.POSITIVE_INFINITY,
      near = best.y;
    for (const at of rows.keys())
      if (Math.abs(at - y) < Math.abs(near - y)) near = at;
    const look = (at: number) => {
      const down = (at - y) ** 2;
      if (down < d)
        for (const seed of rows.get(at) ?? []) {
          const e = (seed.x - x) ** 2 + down;
          if (e < d) {
            d = e;
            best = seed;
          }
        }
    };
    look(near);
    for (const at of rows.keys()) look(at);
    return best;
  };
  const kept = participants.flatMap((participant) => {
    const surface =
      !drawn.includes(participant) &&
      !spare.some((item) => item.contains(participant)) &&
      participant.shadowRoot?.querySelector<HTMLElement>('.surface');
    if (!surface) return [];
    const [x, y] = centre(place(participant));
    const [toX, toY] = centre(
      moved.get(participant)?.box ?? place(participant),
    );
    return [
      {
        host: participant,
        surface,
        order: clamp(along(x, y) / span),
        by: [toX - x, toY - y] as const,
      },
    ];
  });
  for (const group of plans) {
    const destinations = new Map<Part, { x: number; y: number }[]>();
    const jobs = match(group, covers);
    const drawnShapes = group.boxes.filter((box) =>
      jobs.some(({ atom }) => atom === box),
    );
    for (const { part, atom, shared } of jobs) {
      // What a later shape covers stays empty, such as the corner of a cover
      // photo behind an avatar: two grids in one place read as noise.
      const above =
        atom.kind === 'run'
          ? []
          : [
              ...drawnShapes.slice(drawnShapes.indexOf(atom) + 1),
              ...covers.filter((cover) => lies(cover, atom)),
            ];
      const points = layout(atom, part).filter(
        ({ x, y }) => !above.some(({ box }) => inside(box, x, y, part.radius)),
      );
      // Such as a time at the far end of a row of text. Under the row's own
      // line it takes the marks there; with nothing near, its marks appear in
      // place. Sent from the text, they would cross the card on their own.
      const over =
        shared &&
        atom.box.x >= part.box.x - 1 &&
        atom.box.x + atom.box.w <= part.box.x + part.box.w + part.pitch;
      if (shared && gap(part.box, atom.box) > 64) {
        const seed = part.seeds[0] as Seed;
        for (const { x, y } of points)
          travels.push({
            from: { ...seed, x, y },
            x,
            y,
            r: part.radius,
            born: true,
            dies: false,
            appears: true,
            card: group.card,
            order: clamp(along(x, y) / span),
          });
        continue;
      }
      destinations.set(part, [...(destinations.get(part) ?? []), ...points]);
      // A shape that goes far goes as one. Mark by mark it would be squeezed on
      // the way, such as an avatar sent to the other end of its row.
      const [mx, my] = centre(atom.box);
      const together =
        atom.kind !== 'run' &&
        distance(part.box, atom.box) > 2 * Math.max(atom.box.w, atom.box.h);
      for (const point of points) {
        // The source mark at the same place, relative to each shape.
        const u = (point.x - atom.box.x) / Math.max(1, atom.box.w),
          v = (point.y - atom.box.y) / Math.max(1, atom.box.h);
        const seed = nearestSeed(
          part,
          over ? point.x : part.box.x + u * part.box.w,
          shared ? point.y : part.box.y + v * part.box.h,
        );
        // A line without a part, such as a paragraph's fourth when the
        // placeholder had three, unfolds straight up or down from the nearest
        // edge, so several never fan out of one short line.
        const apart = shared && !over;
        travels.push({
          from: apart ? { ...seed, x: point.x } : seed,
          x: point.x,
          y: point.y,
          r: part.radius,
          born: apart || used.has(seed),
          dies: false,
          card: group.card,
          order: clamp(
            (together ? along(mx, my) : along(point.x, point.y)) / span,
          ),
        });
        if (!apart) used.add(seed);
      }
    }
    // Marks nobody needs fold into the nearest destination of their own part
    // and fade. A spare line fades where it is, ahead of the front: folded into
    // a line above, several would fan out. A spare block or circle stays put
    // until the front passes.
    const everywhere = [...destinations.values()].flat();
    for (const part of group.parts) {
      const points = destinations.get(part);
      const fades = !points && part.kind === 'row' && everywhere.length > 0;
      // Words that land on a spare shape take its place.
      const under = new Set(
        points
          ? []
          : part.seeds.filter((seed) =>
              everywhere.some(
                ({ x, y }) => Math.hypot(x - seed.x, y - seed.y) < 10,
              ),
            ),
      );
      for (const seed of part.seeds) {
        if (used.has(seed)) continue;
        let to: { x: number; y: number } | undefined =
          fades || under.has(seed) || under.size * 4 > part.seeds.length
            ? seed
            : undefined;
        let d = Number.POSITIVE_INFINITY;
        for (const point of points ?? []) {
          const e = (point.x - seed.x) ** 2 + (point.y - seed.y) ** 2;
          if (e < d) {
            d = e;
            to = point;
          }
        }
        travels.push({
          from: seed,
          x: to?.x ?? seed.x,
          y: to?.y ?? seed.y,
          r: to ? part.radius : seed.r,
          born: false,
          dies: !!to,
          holds: !to,
          card: group.card,
          order: clamp(along(seed.x, seed.y) / span),
        });
      }
    }
  }

  for (const { chart, card, from: old, to } of charts)
    for (const { seeds } of partsBy.get(chart) ?? [])
      for (const from of seeds) {
        const lands = from.to,
          // Nothing in the real chart for it: it fades where it is.
          dies = !!lands && lands.opacity < 0.02;
        travels.push({
          from,
          x: dies ? from.x : (lands?.x ?? from.x + to.x - old.x),
          y: dies ? from.y : (lands?.y ?? from.y + to.y - old.y),
          r: from.r,
          born: false,
          dies,
          ...(lands ? { lands } : { holds: true }),
          card,
          order: lands
            ? clamp(along(from.x + (lands.turn ?? 0), from.y) / span)
            : 0,
        });
      }

  // Rows the real table doesn't have fade where they are.
  for (const seed of (emptied ? loaderRows : drawnRows)
    .slice(count)
    .flatMap((row) => row.flatMap((part) => part.seeds)))
    travels.push({
      from: seed,
      x: seed.x,
      y: seed.y,
      r: seed.r,
      born: false,
      dies: true,
      order: 0,
    });

  // A list item without a card of its own still has a size, and maybe a line
  // under it, so it counts as one.
  const cardOf = (item: Element | undefined): HTMLElement | undefined =>
    shellOf(item) ??
    (!item ||
    item.localName.startsWith('dotquilt-') ||
    /^(inline|contents|table)/.test(
      win?.getComputedStyle(item).display ?? 'contents',
    )
      ? undefined
      : (item as HTMLElement));

  // A card or bubble around a placeholder grows into the content's own.
  const shells: Shell[] = [];
  const grow = (
    item: Element | undefined,
    element: HTMLElement | undefined,
    target: HTMLElement | undefined,
  ) => {
    if (!item || !element || !target) return;
    const from = place(element),
      to = place(target);
    if (
      Math.abs(from.w - to.w) +
        Math.abs(from.h - to.h) +
        Math.abs(from.x - to.x) +
        Math.abs(from.y - to.y) >
      1
    )
      shells.push({ item, element, target, from, to });
  };
  const inPlace = (from: Element, to: Element) =>
    Math.abs(place(from).x - place(to).x) +
      Math.abs(place(from).y - place(to).y) <
    2;
  if (list) {
    for (let i = 0; i < count; i++) {
      const from = list.from[i],
        to = list.to[i];
      // A board's column grows only with a frame of its own, in its place: its
      // cards move inside it.
      if (i < (list.cards ?? count)) grow(from, cardOf(from), cardOf(to));
      else if (
        from &&
        to &&
        shellOf(from) === from &&
        shellOf(to) === to &&
        inPlace(from, to)
      )
        grow(from, shellOf(from), shellOf(to));
    }
    // And so does the card around a whole list, which stays where it is.
    const around = (item: Element | undefined) => {
      let outer: HTMLElement | null | undefined = item?.parentElement;
      while (outer && shellOf(outer) !== outer) outer = outer.parentElement;
      return outer && region.contains(outer) ? outer : undefined;
    };
    const from = around(list.from[0]),
      to = around(list.to[0]);
    if (from && to && inPlace(from, to)) grow(from, from, to);
  } else if (
    elements.length === 1 &&
    !nodes.some((node) => node instanceof Text && /\S/.test(node.data))
  )
    grow(roots[0], shellOf(roots[0]), shellOf(elements[0]));

  // Real items without a placeholder: the marks the first item would have
  // sent there, already in place.
  const models = drawn
    .filter((participant) => !isChart(participant))
    .flatMap((participant) => partsBy.get(participant) ?? []);
  const model = (kind: Atom['kind']) =>
    models.find((part) => part.kind === (kind === 'run' ? 'row' : kind)) ??
    models[0];
  const ghosts = spots.slice(count).flatMap(({ item, box }, i): Ghost[] => {
    const group = groups[count + i];
    if (!group || !near(box) || !count) return [];
    // An avatar with initials is a picture too, where a circle stands for one.
    const pictures = group.boxes.filter(
      (atom) =>
        !atom.text ||
        (atom.kind === 'round' && models.some((part) => part.kind === 'round')),
    );
    const lines = group.runs
      .filter(
        (run) => !pictures.some(({ box }) => inside(box, ...centre(run), 0)),
      )
      .map((box): Atom => ({ kind: 'run', box }));
    const marks = [...pictures, ...lines].flatMap((atom) => {
      const part = model(atom.kind),
        seed = part?.seeds[0];
      if (!part || !seed) return [];
      return layout(atom, part).map(
        (point): Travel => ({
          from: seed,
          ...point,
          r: part.radius,
          born: true,
          dies: false,
          order: 0,
        }),
      );
    });
    const shell = cardOf(item);
    return [{ box: shell ? place(shell) : box, shell, marks }];
  });
  const replaced = emptied || (!!list && !count);
  return {
    travels,
    width,
    height,
    rtl,
    shells,
    kept,
    drawn,
    spare,
    ghosts,
    replaced,
  };
}

/** An overlay the size of `parent`, over whatever is in it. */
function canvasOf(parent: ParentNode & Node): SVGSVGElement {
  const svg = (parent.ownerDocument as Document).createElementNS(svgns, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('width', '100%');
  svg.setAttribute('height', '100%');
  svg.setAttribute('overflow', 'visible');
  Object.assign(svg.style, { position: 'absolute', inset: '0' });
  parent.append(svg);
  return svg;
}

/** Draws the plan's marks on one overlay, a CSP-safe SVG in the region. */
function overlay(parent: ParentNode & Node, travels: readonly Travel[]) {
  const svg = canvasOf(parent),
    doc = svg.ownerDocument;
  svg.setAttribute('data-dotquilt-morph', '');
  const entries = travels.map((travel) => {
    const mark = travel.from.mark;
    const entry = doc.createElementNS(
      svgns,
      typeof mark !== 'string' ? 'path' : mark === 'dot' ? 'circle' : 'rect',
    ) as SVGElement;
    // A custom mark travels as its own shape, its path set once.
    if (typeof mark !== 'string') {
      entry.setAttribute('d', mark.path);
      entry.setAttribute('fill-rule', mark.fillRule);
    }
    svg.append(entry);
    return { entry, written: new Map<string, number | string>() };
  });
  return {
    /** Writes only what changed, in steps too small to see: it is per frame. */
    place(
      index: number,
      x: number,
      y: number,
      r: number,
      opacity: number,
      accent: boolean,
    ) {
      const mine = entries[index],
        travel = travels[index];
      if (!mine || !travel) return;
      const { entry, written } = mine;
      const put = (name: string, value: number | string) => {
        const next =
          typeof value === 'number' ? Math.round(value * 20) / 20 : value;
        if (written.get(name) === next) return;
        written.set(name, next);
        entry.setAttribute(name, String(next));
      };
      const mark = travel.from.mark;
      if (typeof mark !== 'string')
        put('transform', mark.transform(x, y, r / dotRadius));
      else if (mark === 'dot') {
        put('cx', x);
        put('cy', y);
        put('r', r);
      } else {
        const box = markBox(mark, r);
        put('x', x - box.width / 2);
        put('y', y - box.height / 2);
        put('width', box.width);
        put('height', box.height);
        put('rx', box.radius);
      }
      put('opacity', opacity.toFixed(2));
      put('fill', accent ? travel.from.accent : travel.from.fill);
    },
    dispose() {
      svg.remove();
    },
  };
}

/** Marks that stay where they are: one path, or one each for custom marks. */
function still(parent: HTMLElement, marks: readonly Travel[]): void {
  const first = marks[0]?.from;
  if (!first) return;
  if (typeof first.mark !== 'string') {
    const paint = overlay(parent, marks);
    marks.forEach(({ x, y, r }, i) => {
      paint.place(i, x, y, r, morphTiming.arrive, false);
    });
    return;
  }
  const svg = canvasOf(parent);
  const path = svg.ownerDocument.createElementNS(svgns, 'path');
  path.setAttribute(
    'd',
    marks
      .map(({ x, y, r }) => {
        const { width, height, radius } = markBox(first.mark, r);
        const n = (value: number) => value.toFixed(2);
        const w = width - 2 * radius,
          h = height - 2 * radius,
          corner = (dx: number, dy: number) =>
            `a${n(radius)} ${n(radius)} 0 0 1 ${n(dx * radius)} ${n(dy * radius)}`;
        return `M${n(x - w / 2)} ${n(y - height / 2)}h${n(w)}${corner(1, 1)}v${n(h)}${corner(-1, 1)}h${n(-w)}${corner(-1, -1)}v${n(-h)}${corner(1, -1)}z`;
      })
      .join(''),
  );
  path.setAttribute('fill', first.fill);
  path.setAttribute('opacity', String(morphTiming.arrive));
  svg.append(path);
}

/**
 * The real items no placeholder stood for (`plan.ghosts`): copies of their
 * cards, with marks where their pictures and text will be, that unfold as the
 * region makes room and give way to the content with everything else.
 */
function unfold(root: ShadowRoot, { ghosts }: MorphPlan, total: number) {
  if (!ghosts.length) return { draw() {}, dispose() {} };
  const doc = root.ownerDocument,
    win = doc.defaultView;
  const layer = doc.createElement('span');
  layer.setAttribute('aria-hidden', 'true');
  layer.setAttribute('data-dotquilt-unfold', '');
  Object.assign(layer.style, {
    position: 'absolute',
    inset: '0 0 auto',
    height: `${total}px`,
    pointerEvents: 'none',
  });
  const items = ghosts.map(({ box, shell, marks }) => {
    const item = doc.createElement('span');
    Object.assign(item.style, { position: 'absolute', inset: '0', opacity: 0 });
    const css = shell && win?.getComputedStyle(shell);
    if (css) {
      const card = doc.createElement('span');
      Object.assign(card.style, {
        position: 'absolute',
        boxSizing: 'border-box',
        left: `${box.x}px`,
        top: `${box.y}px`,
        width: `${box.w}px`,
        height: `${box.h}px`,
        background: css.background,
        borderWidth: css.borderWidth,
        borderStyle: css.borderStyle,
        borderColor: css.borderColor,
        borderRadius: css.borderRadius,
        boxShadow: css.boxShadow,
      });
      item.append(card);
    }
    still(item, marks);
    layer.append(item);
    return item;
  });
  root.append(layer);
  return {
    draw(p: number, height: number, mask: string) {
      layer.style.maskImage = mask;
      // What has no room yet stays clear of whatever follows the region.
      layer.style.clipPath = `inset(-40px -40px ${height < total ? (total - height).toFixed(1) : -40}px)`;
      items.forEach((item, i) => {
        const { box } = ghosts[i] as Ghost;
        const wait = 0.12 + 0.16 * (i / items.length);
        const room = clamp((height - box.y - box.h / 2) / (box.h / 2));
        item.style.opacity = `${Math.min(sine((p - wait) / 0.24), room).toFixed(3)}`;
      });
    },
    dispose() {
      layer.remove();
    },
  };
}

/**
 * The default region handoff for skeleton and typing placeholders, and for
 * any placeholder without an animation of its own. Paints both layers itself.
 */
export function createMorph(
  region: HTMLElement,
  participants: readonly HTMLElement[],
  placeholder: HTMLElement,
  request: HandoffRequest,
  duration: number,
): HandoffDriver & { readonly paints: true } {
  const doc = region.ownerDocument;
  // The placeholder keeps its own size and gives up its place in the layout,
  // so the content is measured, and stays, where it ends up.
  const start = hostBox(region),
    layer = localBox(placeholder, start),
    frame = start.height - layer.height,
    before = Math.max(1, (request.shownHeight ?? start.height) - frame);
  const apart = (room: number) => ({
    boxSizing: 'content-box',
    height: `${before}px`,
    // Room for cards that grow: the layer's mask cuts off what leaves it.
    paddingBottom: `${room}px`,
    marginBottom: `${-before - room}px`,
    alignSelf: 'start',
  });
  const measuring = placeholder.animate(apart(0), {
    duration: 0,
    fill: 'both',
  });
  let plan: MorphPlan, after: number;
  const budget = lease(doc, request.report);
  try {
    after = hostBox(region).height - frame;
    const cost = () =>
      plan.travels.length +
      // Built-in marks that stay in place share one path; custom ones can't.
      plan.ghosts.reduce(
        (sum, { marks }) =>
          sum + (typeof marks[0]?.from.mark === 'string' ? 1 : marks.length),
        0,
      );
    plan = planMorph(region, participants);
    if (!available(doc, 'dots', cost()))
      plan = planMorph(region, participants, true);
    if (!budget.set('dots', cost())) throw new RangeError('dot-limit');
  } catch (error) {
    budget.close();
    throw error;
  } finally {
    measuring.cancel();
  }
  const { content, own, current } = request;
  const root = region.shadowRoot as ShadowRoot;
  const paint = overlay(root, plan.travels);
  const extras = unfold(root, plan, Math.max(before, after) + frame);
  // The masks ride on the controller's own clock animations for the two
  // layers (attach), so each layer has exactly one animation.
  let layers: { outgoing: Animation; incoming: Animation } | undefined;
  const room = Math.max(0, after - before) + 40;
  const masked = (layer: 'outgoing' | 'incoming') => {
    let previous = '';
    return (mask: string, more?: Record<string, string>) => {
      const animation = layers?.[layer];
      const key = mask + (more?.clipPath ?? '');
      if (!animation || key === previous) return;
      previous = key;
      const held = Object.fromEntries(
        Object.entries({ maskImage: mask, ...more }).map(([name, value]) => [
          name,
          [value, value],
        ]),
      );
      (animation.effect as KeyframeEffect | null)?.setKeyframes({
        opacity: [1, 1],
        ...held,
      });
    };
  };
  const reveal = masked('incoming'),
    conceal = masked('outgoing');
  const shells = plan.shells.map((shell) => {
    const css = doc.defaultView?.getComputedStyle(shell.element);
    return {
      ...shell,
      // A board's column waits for its spare cards to go before it closes.
      wait: plan.spare.some((item) => shell.element.contains(item)) ? 0.2 : 0,
      right: parseFloat(css?.marginRight ?? '') || 0,
      bottom: parseFloat(css?.marginBottom ?? '') || 0,
      draw: createEffect(shell.element, own),
    };
  });
  const kept = plan.kept.map(({ host, surface, order, by }) => ({
    order,
    by,
    // The host, as it cuts off what leaves it.
    go: by[0] || by[1] ? createEffect(host, own) : undefined,
    ink: createEffect(surface, own),
  }));
  // The region's own height: spare items are gone before it closes over them,
  // and it has opened before the front reaches the new ones.
  let glide = {
    from: before,
    to: after,
    start: after < before ? 0.14 : 0,
    span: 0.48,
  };
  // Cards grow with the region, so the last one's edge is always in it.
  const opening = Math.abs(after - before) > 1 ? glide : undefined;
  /** Where each card is now, and where it was and will be. */
  const cards = new Map<Element | undefined, Shell & { now: Box }>();
  let shown = before,
    clock = 0,
    progress = 0;
  // Images without a size grow the content when they load: follow it.
  const growth = new ResizeObserver(() => {
    const height = content.offsetHeight;
    if (!current() || height <= Math.max(glide.to, shown) + 1) return;
    glide = {
      from: shown,
      to: height,
      start: progress,
      span: clamp(1 - progress, 0.05, 0.3),
    };
  });
  // A streamed reply is ready with its first words, and grows from there. The
  // rest of the handoff then takes `hurry` ms, and the bubble and the region
  // follow the text instead of holding the size it began with.
  const hurry = 260;
  const streams =
    participants.length > 0 &&
    participants.every((part) => part.localName === 'dotquilt-typing-dots');
  const written = () =>
    contentNodes(region).reduce(
      (sum, node) => sum + (node.textContent?.length ?? 0),
      0,
    );
  const first = streams ? written() : 0;
  let grew: number | undefined;
  const writing = new MutationObserver(() => {
    if (grew === undefined && current() && written() > first) grew = clock;
  });
  const stretch = createEffect(region, own);
  const origin = hostBox(region);
  const leaving = plan.spare.map((element, i, { length }) => {
    const { top, height } = localBox(element, origin);
    const bottom = Math.min(top - origin.top + height, before);
    // The last one leaves first, as the list closes up.
    const wait = 0.1 * (1 - (i + 1) / length) + (plan.replaced ? 0.08 : 0);
    // Gone before a closing region's edge would cut its marks: `glide` turned
    // around gives the moment the edge is a little way into it.
    const reached =
      (before - bottom + Math.min(height / 4, 12)) / (before - after);
    const end = Math.min(
      wait + (plan.replaced ? 0.36 : 0.24),
      after < before
        ? glide.start +
            (glide.span * Math.acos(1 - 2 * clamp(reached))) / Math.PI
        : 1,
    );
    return {
      fade: createEffect(element, own),
      end,
      // A card the edge reaches early starts early, so it never blinks out.
      begin: clamp(Math.min(wait, end - 0.2)),
    };
  });
  const offset = (element: HTMLElement) => {
    const box = localBox(element, origin);
    return plan.rtl
      ? front(origin.right - box.right, box.top - origin.top)
      : front(box.left - origin.left, box.top - origin.top);
  };
  const contentOffset = offset(content),
    placeholderOffset = offset(placeholder);
  const span = front(plan.width, plan.height);
  const { travel, stagger, edge, arrive } = morphTiming;
  // Nothing takes shape when a list is replaced, so the content comes sooner.
  const wipeStart = plan.replaced ? 0.16 : morphTiming.wipeStart;
  let release: (() => void) | undefined;
  let hidden = false;
  const draw = (time: number) => {
    if (!current()) return;
    clock = time;
    const p =
      grew === undefined
        ? time
        : mix(grew, 1, clamp(((time - grew) * duration) / hurry));
    // The placeholder's own marks hide while the overlay draws them. Created
    // on the first frame, once the controller owns this handoff's animations.
    if (!hidden) {
      hidden = true;
      // Not the loader itself: a border or a background of its own stays until
      // the content wipes in.
      for (const participant of plan.drawn)
        for (const part of participant.shadowRoot?.children ?? [])
          own(
            part.animate(
              { visibility: ['hidden', 'hidden'] },
              { duration, fill: 'both' },
            ),
          );
    }
    const reach =
      grew === undefined
        ? span
        : front(region.offsetWidth, content.offsetHeight);
    const at =
      -edge + (reach + 3 * edge) * sine((p - wipeStart) / (1 - wipeStart));
    const wipe = (from: string, to: string, shift: number) =>
      `linear-gradient(${plan.rtl ? 256 : 104}deg,${from} ${(at - edge - shift).toFixed(1)}px,${to} ${(at - shift).toFixed(1)}px)`;
    progress = p;
    const height = mix(
      glide.from,
      glide.to,
      sine((p - glide.start) / glide.span),
    );
    shown = height;
    if (grew !== undefined) stretch({});
    else if (Math.abs(glide.to - glide.from) > 1)
      stretch({
        boxSizing: 'border-box',
        height: `${(height + frame).toFixed(1)}px`,
      });
    reveal(wipe('#000', '#0000', contentOffset));
    // The placeholder goes an edge later: where both show the same heading, one
    // of them is always there in full, so it never gets paler.
    conceal(wipe('#0000', '#000', placeholderOffset + edge), {
      ...apart(room),
      clipPath: `inset(-40px -40px ${(before + room - height - 40 * Number(height >= before)).toFixed(1)}px)`,
    });
    extras.draw(p, height + frame, wipe('#0000', '#000', edge));
    for (const { fade, begin, end } of leaving)
      fade({ opacity: 1 - sine((p - begin) / (end - begin)) });
    for (const shell of shells) {
      const q =
        opening || shell.wait
          ? sine((p - Math.max(shell.wait, glide.start)) / glide.span)
          : settle(p / (wipeStart + 0.1));
      const { from, to, target } = shell;
      const grown = grew !== undefined;
      const w = mix(from.w, grown ? target.offsetWidth : to.w, q),
        h = mix(from.h, grown ? target.offsetHeight : to.h, q),
        x = mix(from.x, to.x, q),
        y = mix(from.y, to.y, q);
      cards.set(shell.item, { ...shell, now: { x, y, w, h, r: 0 } });
      shell.draw({
        width: `${w.toFixed(1)}px`,
        height: `${h.toFixed(1)}px`,
        // Limits of its own, tighter than the content's, would stop it short.
        minWidth: '0px',
        maxWidth: 'none',
        minHeight: '0px',
        maxHeight: 'none',
        // Its neighbours keep their places: the margins take up the change.
        marginRight: `${(shell.right + from.w - w).toFixed(1)}px`,
        marginBottom: `${(shell.bottom + from.h - h).toFixed(1)}px`,
        translate: `${(x - from.x).toFixed(1)}px ${(y - from.y).toFixed(1)}px`,
        boxSizing: 'border-box',
      });
    }
    // Marks that stay in their block darken like the ones that travel.
    for (const { order, by, go, ink } of kept) {
      const q = sine((p - stagger * order) / travel);
      ink({ opacity: mix(restOpacity, arrive, q) });
      go?.({
        translate: `${(by[0] * q).toFixed(1)}px ${(by[1] * q).toFixed(1)}px`,
      });
    }
    plan.travels.forEach((item, index) => {
      const q = sine((p - stagger * item.order) / travel);
      let x = mix(item.from.x, item.x, q),
        y = mix(item.from.y, item.y, q),
        held = 1;
      const card = item.card && cards.get(item.card);
      if (card) {
        // Its place in the card, which is on its way too. A line the card has
        // no room for yet waits until it has.
        const { from, to, now } = card;
        const there = item.appears ? 1 : q;
        x += now.x - mix(from.x, to.x, there);
        y += now.y - mix(from.y, to.y, there);
        const edge = Math.min(now.y + now.h - y, now.x + now.w - x, x - now.x);
        held = clamp((edge - item.r) / 4 + 1);
      }
      const start = item.born ? 0 : item.from.o;
      const opacity = item.holds
        ? start
        : item.dies
          ? mix(start, 0, clamp(q * 1.4))
          : mix(start, item.lands?.opacity ?? arrive, q) *
            (item.lands?.crosses ? Math.abs(1 - 2 * q) : 1);
      // Ahead of the front a mark stays; inside the soft edge it gives way.
      const stay = clamp(
        (front(plan.rtl ? plan.width - x : x, y) - at + edge) / edge,
      );
      // A mark with no place in shorter content leaves before the card's edge
      // reaches it.
      const room =
        (item.dies || item.holds) && glide.to < glide.from
          ? clamp((height - y) / clamp(before - y, 1, 12))
          : 1;
      paint.place(
        index,
        x,
        y,
        mix(item.from.r, item.r, q),
        opacity * stay * room * held,
        // Lit while travelling, as if the idle glow carried it; ink on arrival.
        // On a chart's line it stays lit: the line draws in over it.
        item.lands ? q > 0.3 : !item.holds && q > 0.08 && q < 0.82,
      );
    });
  };
  return {
    duration,
    paints: true,
    draw,
    // The text of a streamed reply is all out: nothing is left to show.
    over: () => grew !== undefined && progress >= 1,
    attach(outgoing, incoming) {
      layers = { outgoing, incoming };
    },
    activate(callback) {
      release ??= frames(region, callback);
      growth.observe(content);
      if (streams)
        writing.observe(region, {
          childList: true,
          characterData: true,
          subtree: true,
        });
    },
    dispose() {
      release?.();
      release = undefined;
      growth.disconnect();
      writing.disconnect();
      paint.dispose();
      extras.dispose();
      budget.close();
    },
  };
}
