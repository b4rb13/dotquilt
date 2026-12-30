import { hostBox, localRect } from './local-box.js';
import { curves, dotRadius, glowColor } from './marks.js';

/**
 * `refresh-effect="changes"`: when a refresh lands, the values that changed
 * show as a short run of marks, and the new value comes in as they leave.
 * What stayed the same doesn't move. It loads when an element first asks for it.
 */

/** Every text a region showed, in order. */
export type Shown = readonly string[];

/** Past this many, a new page or order came in, not a few new values. */
const most = 24;
const pitch = 9;
/** ms: marks brighten, then leave from the start of each value to its end. */
const timing = {
  rise: 110,
  hold: 110,
  leave: 160,
  wave: 150,
  next: 28,
  letters: 90,
  fade: 240,
};

const own =
  '[slot],[data-dotquilt-static],[data-dotquilt-style],style,script,template,textarea,select,dotquilt-region,dotquilt-text-loader[refresh-effect=changes]';

function* texts(region: HTMLElement): Generator<Text> {
  const walker = region.ownerDocument.createTreeWalker(region, 5, (node) =>
    node.nodeType === 1
      ? (node as Element).matches(own)
        ? 2
        : 3
      : (node as Text).data.trim()
        ? 1
        : 3,
  );
  for (let i = 0; i < 4000 && walker.nextNode(); i++)
    if (walker.currentNode.nodeType === 3) yield walker.currentNode as Text;
}

export const shown = (region: HTMLElement): Shown =>
  [...texts(region)].map((node) => node.data.trim());

/**
 * Which of `after` say something new. Texts are compared in order, so a value
 * is new even when another row already said the same; what then remains only
 * moved if it was there before.
 */
export function news(before: Shown, after: Shown): number[] {
  const same = before.length === after.length;
  const short = Math.min(before.length, after.length);
  let head = 0;
  while (!same && head < short && before[head] === after[head]) head++;
  let tail = 0;
  while (
    !same &&
    tail < short - head &&
    before.at(-1 - tail) === after.at(-1 - tail)
  )
    tail++;
  const stays = (i: number) =>
    same ? before[i] === after[i] : i < head || i >= after.length - tail;
  const gone = new Map<string, number>();
  before.forEach((value, i) => {
    if (same ? value !== after[i] : i >= head && i < before.length - tail)
      gone.set(value, (gone.get(value) ?? 0) + 1);
  });
  return after.flatMap((value, i) => {
    if (stays(i)) return [];
    const left = gone.get(value) ?? 0;
    if (left) gone.set(value, left - 1);
    return left ? [] : [i];
  });
}

/** The elements whose letters give way: none inside another, none in use. */
function hostsOf(region: HTMLElement, nodes: readonly Text[]): HTMLElement[] {
  const { activeElement: focus, body } = region.ownerDocument;
  const all = new Set<HTMLElement>();
  // A TextLoader's value is its own text.
  for (const { parentElement: host } of nodes)
    if (host && (host !== region || region.localName !== 'dotquilt-region'))
      all.add(host);
  return [...all].filter((host) => {
    for (
      let up = host.parentElement;
      up && up !== region;
      up = up.parentElement
    )
      if (all.has(up)) return false;
    if (focus && focus !== body && focus !== region)
      if (focus.contains(host) || host.contains(focus)) return false;
    return (
      host.checkVisibility?.({
        opacityProperty: true,
        visibilityProperty: true,
      }) ?? true
    );
  });
}

/** Where `host` shows its text, in the region's own pixels. */
function boxesOf(region: HTMLElement, host: HTMLElement) {
  const win = region.ownerDocument.defaultView;
  const origin = hostBox(region);
  let left = 0,
    top = 0,
    right = win?.innerWidth ?? 0,
    bottom = win?.innerHeight ?? 0;
  for (
    let up: HTMLElement | null = host;
    up && up !== region;
    up = up.parentElement
  ) {
    const css = win?.getComputedStyle(up);
    if (!css || (css.overflowX === 'visible' && css.overflowY === 'visible'))
      continue;
    const box = up.getBoundingClientRect();
    left = Math.max(left, box.left);
    top = Math.max(top, box.top);
    right = Math.min(right, box.right);
    bottom = Math.min(bottom, box.bottom);
  }
  return [...texts(host)].flatMap((node) => {
    const range = region.ownerDocument.createRange();
    range.selectNodeContents(node);
    return [...range.getClientRects()].flatMap((box) => {
      const x = Math.max(left, box.left),
        width = Math.min(right, box.right) - x;
      // A line counts once most of it shows: its marks sit in its middle.
      const middle = box.top + box.height / 2;
      if (width < 4 || middle < top || middle > bottom) return [];
      const shown = localRect(
        new DOMRect(x, box.top, width, box.height),
        origin,
      );
      return [
        {
          x: shown.left - origin.left,
          y: shown.top - origin.top,
          width: shown.width,
          height: shown.height,
        },
      ];
    });
  });
}

/** Plays the effect, and returns how to end it early. */
export function play(region: HTMLElement, before: Shown): () => void {
  const doc = region.ownerDocument;
  const win = doc.defaultView;
  const animations: Animation[] = [];
  const nodes = [...texts(region)];
  const visible = hostsOf(
    region,
    news(
      before,
      nodes.map((node) => node.data.trim()),
    ).flatMap((i) => nodes[i] ?? []),
  )
    .map((host) => ({ host, boxes: boxesOf(region, host) }))
    .filter(({ boxes }) => boxes.length);
  if (!visible.length) return () => {};
  if (visible.length > most) {
    const nodes = [...region.children].filter(
      (child): child is HTMLElement => !child.matches(own),
    );
    for (const node of nodes)
      animations.push(
        node.animate(
          { opacity: [0.35, 1] },
          { duration: 420, easing: curves.fade },
        ),
      );
    return () => {
      for (const animation of animations) animation.cancel();
    };
  }
  const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('data-dotquilt-changes', '');
  svg.setAttribute('width', '100%');
  svg.setAttribute('height', '100%');
  svg.setAttribute('overflow', 'visible');
  svg.setAttribute('fill', glowColor);
  Object.assign(svg.style, {
    position: 'absolute',
    inset: '0',
    pointerEvents: 'none',
  });
  region.shadowRoot?.append(svg);
  let last: Animation | undefined;
  let end = 0;
  for (const [i, { host, boxes }] of visible.entries()) {
    const start = i * timing.next;
    const rtl = win?.getComputedStyle(host).direction === 'rtl';
    const leave = start + timing.rise + timing.hold;
    const total = leave + timing.letters + timing.fade;
    // Every element that holds letters, as each can have its own colour.
    const holders = new Set([...texts(host)].map((node) => node.parentElement));
    for (const holder of holders)
      if (holder)
        animations.push(
          holder.animate(
            [
              { color: 'transparent', offset: 0 },
              {
                color: 'transparent',
                offset: (leave + timing.letters) / total,
                easing: curves.fade,
              },
              {},
            ],
            { duration: total },
          ),
        );
    for (const box of boxes) {
      const columns = Math.max(1, Math.floor(box.width / pitch));
      const rows = Math.max(1, Math.round((box.height * 0.72) / pitch));
      const x0 = box.x + (box.width - (columns - 1) * pitch) / 2;
      // Digits and capitals sit a little below the middle of their line.
      const y0 =
        box.y + box.height * 0.04 + (box.height - (rows - 1) * pitch) / 2;
      for (let column = 0; column < columns; column++) {
        const at = columns > 1 ? column / (columns - 1) : 0;
        const wave = rtl ? 1 - at : at;
        const marks = doc.createElementNS('http://www.w3.org/2000/svg', 'g');
        for (let row = 0; row < rows; row++) {
          const mark = doc.createElementNS(
            'http://www.w3.org/2000/svg',
            'circle',
          );
          mark.setAttribute('cx', String(x0 + column * pitch));
          mark.setAttribute('cy', String(y0 + row * pitch));
          mark.setAttribute('r', String(dotRadius));
          marks.append(mark);
        }
        svg.append(marks);
        const until = leave + wave * timing.wave + timing.leave;
        const animation = marks.animate(
          [
            { opacity: 0.5, offset: 0, easing: curves.fade },
            { opacity: 0.85, offset: timing.rise / until },
            {
              opacity: 0.85,
              offset: (until - timing.leave) / until,
              easing: curves.sine,
            },
            { opacity: 0, offset: 1 },
          ],
          { duration: until, fill: 'both' },
        );
        animations.push(animation);
        if (until > end) {
          end = until;
          last = animation;
        }
      }
    }
  }
  const stop = () => {
    for (const animation of animations) animation.cancel();
    svg.remove();
  };
  if (last) last.onfinish = stop;
  return stop;
}
