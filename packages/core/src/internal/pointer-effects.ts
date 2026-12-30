import type { Dot } from '../animations.js';
import { customMark, markShapeOf } from './custom-marks.js';
import { media } from './dom.js';
import { frames } from './frames.js';
import { hostBox, type LocalBox, localBox } from './local-box.js';
import { dotRadius, glowColor, markBox, markColor, markOf } from './marks.js';
import { clamp } from './math.js';
import { measureSurface } from './measure-surface.js';
import { createEntry, type Entry, placeEntry } from './painter.js';
import type {
  PointerField,
  PointerRequest,
  PointerResponse,
} from './pointer.js';
import {
  opacityOf,
  type SurfaceMarks,
  skeletonSurfaces,
} from './skeleton-marks.js';

/**
 * The pointer responses (design/SPEC.md). Each says, for a mark at a distance
 * from the pointer, how far it moves away, how much it grows and how brightly
 * it lights up. Painters ask per mark (`through`); a skeleton's marks
 * are CSS, so the ones that move are drawn over a hole cut in its layers.
 */

/** What a response does to one mark. */
interface Answer {
  /** Moves the mark this far from the pointer, in px; negative is towards it. */
  readonly push?: number;
  readonly scale?: number;
  /** The accent's opacity over the mark. */
  readonly light: number;
}
interface State {
  /** 0 when the pointer is away, 1 when it is here; eased between. */
  readonly strength: number;
  /** How much larger than a mark the space it has is, across or down. */
  readonly room: number;
  /** Where the pointer has been, newest last, with the age of each in ms. */
  readonly steps: readonly { x: number; y: number; age: number }[];
}
interface Effect {
  /** How far from the pointer it is felt, in px. */
  readonly reach: number;
  /** Marks leave their place, so a skeleton can't keep drawing them there. */
  readonly moves?: boolean;
  /** Distance the pointer travels between two remembered steps, in px. */
  readonly every?: number;
  /** The least time between two steps, in ms. */
  readonly apart?: number;
  /** How far from a remembered step it is felt, in px. */
  readonly spread?: number;
  /** How long a step is remembered, in ms. */
  readonly keep?: number;
  answer(distance: number, state: State, x: number, y: number): Answer;
}

/** 1 at the pointer, easing to 0 at `reach`. */
const near = (distance: number, reach: number) => {
  const t = clamp(1 - distance / reach);
  return t * t * (3 - 2 * t);
};
/** 0 at the pointer and at `reach`, so neighbours never cross. */
const swell = (distance: number, reach: number) =>
  distance < reach
    ? Math.sin((Math.PI * distance) / reach) * (1 - distance / reach)
    : 0;

const effects: Partial<Record<PointerResponse, Effect>> = {
  /** Marks light up; nothing moves. */
  lift: {
    reach: 56,
    answer: (d, { strength }) => ({
      light: 0.9 * strength * clamp(1 - d / 56),
    }),
  },
  /** Marks swell under the pointer, up to the space they have. */
  grow: {
    reach: 64,
    moves: true,
    answer: (d, { strength, room }) => {
      const f = strength * near(d, 64);
      return {
        scale: 1 + (clamp(room * 0.92, 1.12, 1.8) - 1) * f,
        light: 0.7 * f,
      };
    },
  },
  /** Marks make way for the pointer. */
  part: {
    reach: 72,
    moves: true,
    answer: (d, { strength }) => ({
      push: 15 * strength * swell(d, 72),
      light: 0.45 * strength * near(d, 72),
    }),
  },
  /** Marks lean in towards the pointer, as close as they fit. */
  gather: {
    reach: 72,
    moves: true,
    answer: (d, { strength, room }) => ({
      push:
        -(72 / Math.PI) *
        0.8 *
        Math.max(0.1, 1 - 1.1 / room) *
        strength *
        swell(d, 72),
      light: 0.7 * strength * near(d, 60),
    }),
  },
  /** Rings travel out from where the pointer moves. */
  ripple: {
    reach: 32,
    every: 48,
    apart: 280,
    spread: 160,
    keep: 1100,
    answer: (d, { strength, steps }, x, y) => {
      let ring = 0;
      for (const step of steps) {
        const life = step.age / 1100;
        const front = 132 * (1 - (1 - life) ** 2);
        const off = (Math.hypot(x - step.x, y - step.y) - front) / 11;
        ring = Math.max(ring, Math.exp(-off * off) * (1 - life) ** 1.5);
      }
      return {
        scale: 1 + 0.3 * ring,
        light: Math.max(0.9 * ring, 0.4 * strength * near(d, 32)),
      };
    },
  },
  /** Marks stay lit where the pointer passed, then fade. */
  trail: {
    reach: 26,
    every: 6,
    spread: 24,
    keep: 900,
    answer: (d, { strength, steps }, x, y) => {
      let light = 0.9 * strength * near(d, 26);
      for (const step of steps)
        light = Math.max(
          light,
          0.9 *
            (1 - step.age / 900) ** 1.5 *
            near(Math.hypot(x - step.x, y - step.y), 24),
        );
      return { light };
    },
  },
};
const still: Effect = { reach: 0, answer: () => ({ light: 0 }) };
/** Steps kept at most, so a fast pointer costs no more than a slow one. */
const stepLimit = 48;

/** How much room a host's marks have: their pitch over their size. */
function roomOf(host: HTMLElement): number {
  const win = host.ownerDocument.defaultView,
    surface = host.shadowRoot?.querySelector('.surface');
  // TextLoader's glyph marks: a pitch of about 2.8 radii (painter.ts).
  if (!win || !surface) return 1.4;
  const { across, down, size } = measureSurface(win, surface, hostBox(host));
  const custom = customMark(host.getAttribute('mark')),
    mark = markOf(host);
  const box = custom
    ? { width: custom.size, height: custom.size }
    : mark === 'dot'
      ? { width: size, height: size }
      : markBox(mark, dotRadius);
  const room = Math.min(across / box.width, down / box.height);
  return Number.isFinite(room) ? Math.max(1, room) : 1.4;
}

/** The pointer over a loader, in the loader's own pixels, and the loader's size. */
interface Place {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}
/** Where the pointer is in a loader, whatever scale the loader is shown at. */
function placeIn(host: HTMLElement, event: PointerEvent): Place {
  const own = hostBox(host);
  // A chart's or table's marks count from its painter, inside any padding.
  const field =
    host.hasAttribute('data-dotquilt-surface') &&
    host.shadowRoot?.querySelector('svg[data-dotquilt-painter]');
  const box = field ? localBox(field, own) : own;
  return {
    x: event.clientX / box.scaleX - box.left,
    y: event.clientY / box.scaleY - box.top,
    width: box.width,
    height: box.height,
  };
}

/** Follows the pointer for one loader until it is disposed. */
export function connectPointer(
  host: HTMLElement,
  { name, target, painted, render }: PointerRequest,
  /** The pointer's last move, if it came before this. */
  early?: PointerEvent,
): PointerField {
  const effect = effects[name] ?? still;
  const win = host.ownerDocument.defaultView ?? window;
  let place: Place | undefined;
  let x = 0,
    y = 0,
    width = 0,
    height = 0,
    last = 0;
  let release: (() => void) | undefined;
  let steps: { x: number; y: number; age: number }[] = [];
  const state = {
    strength: 0,
    room: 1.4,
    get steps() {
      return steps;
    },
  };
  const answerAt = (atX: number, atY: number) => {
    const dx = atX - x,
      dy = atY - y,
      d = Math.hypot(dx, dy);
    const { push = 0, scale = 1, light } = effect.answer(d, state, atX, atY);
    return {
      x: atX + (d ? (dx / d) * push : 0),
      y: atY + (d ? (dy / d) * push : 0),
      scale,
      light,
    };
  };
  // A mark grows no further than the loader's edge, unless it was past it.
  const grown = (r: number, scale: number, atX: number, atY: number) =>
    Math.min(
      r * scale,
      Math.max(r, Math.min(atX, atY, width - atX, height - atY)),
    );
  let overlay: ReturnType<typeof createOverlay> | undefined;
  const frame = () => {
    const time = win.performance.now(),
      delta = Math.min(64, time - last);
    last = time;
    // Exponential easing: smooth from wherever it is, whatever the frame rate.
    const target = place ? 1 : 0;
    state.strength += (target - state.strength) * (1 - Math.exp(-delta / 110));
    if (Math.abs(target - state.strength) < 0.004) state.strength = target;
    if (place) {
      const ease = 1 - Math.exp(-delta / 55);
      x += (place.x - x) * ease;
      y += (place.y - y) * ease;
      if (Math.hypot(place.x - x, place.y - y) < 0.1) ({ x, y } = place);
    }
    const { keep = 0, every = 0, apart = 0 } = effect;
    for (const step of steps) step.age += delta;
    steps = steps.filter((step) => step.age < keep);
    const before = steps.at(-1);
    if (
      place &&
      every &&
      (before
        ? before.age >= apart && Math.hypot(before.x - x, before.y - y) >= every
        : x !== place.x || y !== place.y || !state.strength)
    )
      steps = [...steps, { x, y, age: 0 }].slice(-stepLimit);
    const settled =
      !steps.length &&
      state.strength === target &&
      (!place || (x === place.x && y === place.y));
    if (settled) {
      release?.();
      release = undefined;
    }
    if (painted) render();
    else overlay?.draw();
    if (settled && !place) {
      overlay?.dispose();
      overlay = undefined;
    }
  };
  const follow = (next?: Place) => {
    if (next) {
      ({ width, height } = next);
      // The pointer enters here: start from it instead of gliding over.
      if (!place && state.strength < 0.05) {
        ({ x, y } = next);
        if (effect.every) steps = [...steps, { x, y, age: 0 }];
      }
      if (!place && !release) {
        state.room = roomOf(host);
        if (!painted)
          overlay = createOverlay(host, effect, answerAt, grown, () => {
            const { reach, spread = 0 } = effect;
            const area = {
              left: x - reach,
              right: x + reach,
              top: y - reach,
              bottom: y + reach,
            };
            for (const step of steps) {
              area.left = Math.min(area.left, step.x - spread);
              area.right = Math.max(area.right, step.x + spread);
              area.top = Math.min(area.top, step.y - spread);
              area.bottom = Math.max(area.bottom, step.y + spread);
            }
            return { x, y, area };
          });
      }
    } else if (!place) return;
    place = next;
    if (!release) {
      last = win.performance.now();
      release = frames(host, frame);
    }
  };
  const moved = (event: PointerEvent) => {
    const { reach } = effect;
    const next =
      event.pointerType !== 'touch' &&
      media(win, '(hover:hover) and (pointer:fine)') &&
      placeIn(host, event);
    // A response reaches past the pointer, so a loader next to it answers too.
    follow(
      next &&
        next.x >= -reach &&
        next.y >= -reach &&
        next.x <= next.width + reach &&
        next.y <= next.height + reach
        ? next
        : undefined,
    );
  };
  const left = () => follow();
  target.addEventListener('pointermove', moved);
  target.addEventListener('pointerleave', left);
  if (early && target.matches(':hover')) moved(early);
  const active = () => state.strength > 0 || steps.length > 0;
  const respond = (dot: Dot) => {
    const { x: toX, y: toY, scale, light } = answerAt(dot.x, dot.y);
    if (toX === dot.x && toY === dot.y && scale === 1) return { dot, light };
    // Never past the loader's edge, unless the mark already was.
    const within = (to: number, from: number, size: number) =>
      clamp(to, Math.min(from, dot.size), Math.max(from, size - dot.size));
    const x = within(toX, dot.x, width),
      y = within(toY, dot.y, height);
    return {
      dot: {
        ...dot,
        x,
        y,
        size: grown(dot.size, scale, x, y),
      },
      light,
    };
  };
  return {
    name,
    target,
    painted,
    get at() {
      return place && { x: place.x, y: place.y };
    },
    respond,
    through(limit, write) {
      const lit: Dot[] = [];
      let count = 0;
      return {
        dot(value) {
          count++;
          if (!active()) return write(value);
          const { dot, light } = respond(value);
          write(dot);
          if (light > 0.02 && value.tone !== 'accent')
            lit.push({
              ...dot,
              opacity: light * Math.min(1, value.opacity * 3),
              tone: 'accent',
            });
        },
        end() {
          for (const dot of lit.slice(0, Math.max(0, limit - count)))
            write(dot);
        },
      };
    },
    remeasure: () => overlay?.remeasure(),
    dispose() {
      target.removeEventListener('pointermove', moved);
      target.removeEventListener('pointerleave', left);
      release?.();
      overlay?.dispose();
    },
  };
}

/** One set of drawn marks, reusing its nodes from frame to frame. */
function createLayer(host: HTMLElement, parent: Element, fill: string) {
  const doc = host.ownerDocument,
    mark = markShapeOf(host),
    pool: Entry[] = [];
  let used = 0;
  return {
    mark(x: number, y: number, r: number, opacity: number) {
      let entry = pool[used];
      if (!entry) {
        entry = createEntry(doc, mark);
        entry.setAttribute('fill', fill);
        pool.push(entry);
        parent.append(entry);
      }
      used++;
      if (entry[0] !== x || entry[1] !== y || entry[2] !== r) {
        placeEntry(entry, mark, x, y, r, 0, false);
        entry[0] = x;
        entry[1] = y;
        entry[2] = r;
      }
      if (entry[3] !== opacity) {
        entry.setAttribute('opacity', String(opacity));
        entry[3] = opacity;
      }
    },
    end() {
      for (const entry of pool.splice(used)) entry.remove();
      used = 0;
    },
  };
}

/**
 * A skeleton's marks are a CSS pattern, which can't move one mark. Near the
 * pointer the pattern gets a hole, cut between marks, and the marks in it are
 * drawn where the response puts them; the idle glow's copy gets the same, so
 * the glow still sweeps over them. A response that moves nothing needs no
 * hole: it only draws the lit marks on top.
 */
function createOverlay(
  host: HTMLElement,
  effect: Effect,
  answerAt: (
    x: number,
    y: number,
  ) => { x: number; y: number; scale: number; light: number },
  grown: (r: number, scale: number, x: number, y: number) => number,
  /** The pointer, and the area outside which no mark answers. */
  where: () => {
    x: number;
    y: number;
    area: { left: number; right: number; top: number; bottom: number };
  },
) {
  const root = host.shadowRoot;
  const doc = host.ownerDocument;
  const pulse = root?.querySelector('.pulse');
  const sheet = (parent: ParentNode) => {
    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('data-dotquilt-pointer', '');
    // Through the CSSOM, so a strict CSP still applies.
    svg.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;mask:none;overflow:visible';
    parent.append(svg);
    return svg;
  };
  const top = root ? sheet(root) : undefined;
  const glow = pulse && effect.moves ? sheet(pulse) : undefined;
  let shape = markShapeOf(host);
  // The drawn marks breathe with the pattern around them.
  const field =
    top && effect.moves
      ? top.appendChild(doc.createElementNS(top.namespaceURI ?? '', 'g'))
      : undefined;
  const layers = () => ({
    base: field && createLayer(host, field, markColor),
    glow: glow && createLayer(host, glow, markColor),
    light: top && createLayer(host, top, glowColor),
  });
  let drawn = layers();
  let surfaces: (SurfaceMarks & { cut: LocalBox; copy?: HTMLElement })[] = [];
  let offset = { x: 0, y: 0 };
  let measured = false;
  const patch = (surface: HTMLElement | undefined, path: string) => {
    if (surface && surface.style.clipPath !== path)
      surface.style.clipPath = path;
  };
  const measure = () => {
    measured = true;
    for (const { surface, copy } of surfaces) {
      patch(surface, '');
      patch(copy, '');
    }
    if (!top) return;
    if (shape !== markShapeOf(host)) {
      shape = markShapeOf(host);
      field?.replaceChildren();
      top.replaceChildren(...(field ? [field] : []));
      glow?.replaceChildren();
      drawn = layers();
    }
    const box = hostBox(host),
      origin = localBox(top, box);
    offset = { x: origin.left - box.left, y: origin.top - box.top };
    const copies = [
      ...(pulse?.querySelectorAll<HTMLElement>('.surface') ?? []),
    ];
    surfaces = skeletonSurfaces(host, origin).map((marks) => {
      const own = localBox(marks.surface, origin);
      const copy = copies[marks.index];
      return {
        ...marks,
        cut: {
          ...own,
          left: own.left - origin.left,
          top: own.top - origin.top,
        },
        ...(copy && { copy }),
      };
    });
  };
  return {
    remeasure() {
      measured = false;
    },
    draw() {
      if (!measured) measure();
      if (field && surfaces[0])
        field.setAttribute('opacity', String(opacityOf(surfaces[0].surface)));
      const { x: atX, y: atY, area } = where(),
        px = atX - offset.x,
        py = atY - offset.y;
      for (const { surface, copy, cut, shape: grid, seeds, edge } of surfaces) {
        // The hole's sides run between two rows or columns of marks.
        const snap = (value: number, start: number, step: number, up: number) =>
          start + Math.floor((value - start) / step + up) * step;
        const { reach } = effect;
        const startX = grid.x + grid.columnOffset,
          startY = grid.y + grid.rowOffset;
        const left = snap(px - reach, startX, grid.columnStep, 0),
          right = snap(px + reach, startX, grid.columnStep, 1),
          upper = snap(py - reach, startY, grid.rowStep, 0),
          lower = snap(py + reach, startY, grid.rowStep, 1);
        let hole = false;
        for (const seed of seeds) {
          const held =
            seed.x > left && seed.x < right && seed.y > upper && seed.y < lower;
          if (effect.moves && !held) continue;
          hole ||= held;
          const fromX = seed.x + offset.x,
            fromY = seed.y + offset.y;
          if (
            !held &&
            (fromX < area.left ||
              fromX > area.right ||
              fromY < area.top ||
              fromY > area.bottom)
          )
            continue;
          const to = answerAt(fromX, fromY);
          const [x, y] = edge(seed, to.x - offset.x, to.y - offset.y);
          const r = grown(seed.r, to.scale, x + offset.x, y + offset.y);
          if (effect.moves) {
            drawn.base?.mark(x, y, r, seed.cover);
            drawn.glow?.mark(x, y, r, seed.cover);
          }
          if (to.light > 0.02)
            drawn.light?.mark(x, y, r, to.light * seed.cover);
        }
        const path =
          effect.moves && hole
            ? `path(evenodd, "M-9 -9H${cut.width + 9}V${cut.height + 9}H-9ZM${left - cut.left} ${upper - cut.top}H${right - cut.left}V${lower - cut.top}H${left - cut.left}Z")`
            : '';
        patch(surface, path);
        patch(copy, path);
      }
      for (const layer of Object.values(drawn)) layer?.end();
    },
    dispose() {
      for (const { surface, copy } of surfaces) {
        patch(surface, '');
        patch(copy, '');
      }
      top?.remove();
      glow?.remove();
    },
  };
}
