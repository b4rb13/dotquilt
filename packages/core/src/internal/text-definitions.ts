import type { AnimationSurface, Dot, RevealFrame } from '../animations.js';
import type {
  LabelPulseOptions,
  ScrambleOptions,
  TextHandoffOptions,
} from '../text-animations.js';
import { brand } from './binding.js';
import { morphTiming } from './marks.js';
import { clamp } from './math.js';
import { alphabetOf, glyph, showsUnset } from './text-glyphs.js';
import { textMorphDefinition } from './text-morph.js';
import { createTextHandoff, createTextRunner } from './text-playback.js';

export interface TextDraw {
  readonly surface: AnimationSurface<'text'>;
  readonly timeMs: number;
  /** How far ahead of `timeMs` this loader scrambles; see `GLOW`. */
  readonly ahead?: number;
  dot(value: Dot): void;
}
export interface TextReveal<P = unknown> extends TextDraw {
  readonly progress: number;
  readonly prepared: Readonly<P>;
  /** Whether the text runs right to left. */
  readonly rtl?: boolean;
  reveal(frame: TextRevealFrame): void;
}
/** A reveal frame; `front` wipes the text in behind a soft edge `edge` px wide. */
export interface TextRevealFrame extends RevealFrame {
  readonly front?: number;
  readonly edge?: number;
  readonly rtl?: boolean;
}
function definition<P extends 'idle' | 'handoff', I extends object>(
  name: string,
  phase: P,
  implementation: I,
) {
  return Object.freeze({
    family: 'text' as const,
    phase,
    id: `dotquilt/${name}`,
    runner: createTextRunner,
    handoff: createTextHandoff,
    ...implementation,
  });
}
export function textBinding<P extends 'idle' | 'handoff', O extends object>(
  definition: { family: 'text'; phase: P; id: string },
  options: O,
): import('../animations.js').AnimationBinding<'text', P, O> {
  return Object.freeze({
    contractVersion: 1,
    family: 'text',
    phase: definition.phase,
    id: definition.id,
    options: Object.freeze(options),
    [brand]: definition,
  }) as unknown as import('../animations.js').AnimationBinding<'text', P, O>;
}
export const noise = (seed: number) =>
  Math.abs(Math.sin(seed * 127.1) * 43758.5453) % 1;
/** The letters a character of another alphabet scrambles through. */
const letters = (character: string) => {
  const [, , first, count] = alphabetOf(character) ?? [];
  return first
    ? String.fromCharCode(...Array.from({ length: count }, (_, i) => first + i))
    : character;
};
/** Small letters that take about the same room: narrow, wide, tall, and so on. */
const shapes = ['fijlrt', 'mw', 'bdhk', 'gpqy', 'aceosunvxz'];
/**
 * Another character of the same kind, so that a waiting word has the outline of
 * the real one; `from` 1 leaves out a zero.
 */
export const randomCharacter = (character: string, seed: number, from = 0) => {
  // An accented letter is drawn as the one under its accent.
  const plain = character.normalize('NFD')[0] ?? character;
  let pool = /[0-9]/.test(character)
    ? '0123456789'
    : /[A-Z]/.test(plain)
      ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
      : /[٠-٩]/.test(character)
        ? '٠١٢٣٤٥٦٧٨٩'
        : /[۰-۹]/.test(character)
          ? '۰۱۲۳۴۵۶۷۸۹'
          : (shapes.find((letters) => letters.includes(plain)) ??
            letters(character));
  if (character !== character.toUpperCase()) pool = pool.toLowerCase();
  return (
    pool[from + Math.floor(noise(seed) * (pool.length - from))] ?? character
  );
};
function still(context: TextDraw): undefined {
  if (context.surface.input.precise)
    // The marks of a number are smaller than a skeleton's, so they need more
    // ink to look as strong: the smaller the text, the more.
    for (const cell of context.surface.input.mask)
      glyph(
        cell,
        cell.character,
        context.dot,
        clamp(16 / cell.bounds.height, 0.45, 0.75),
      );
}
/**
 * One pass of the glow, in ms. Loaders side by side start whole passes apart:
 * the glow crosses them together, but equal masks don't show equal characters.
 */
export const GLOW = 2800;
export const scrambleDefinition = /* @__PURE__ */ Object.freeze({
  family: 'text' as const,
  phase: 'idle' as const,
  id: 'dotquilt/scramble',
  runner: createTextRunner,
  still,
  /**
   * design/SPEC.md: each character changes every ~500 ms (with a small
   * per-character offset, so they don't flip together) and cross-fades to
   * the next over 200 ms, so most of them can be read at any moment. An
   * amount never starts with a zero, and letters beside digits, such as the
   * unit in `00 min`, keep still. A teal glow drifts across every 2.8 s.
   */
  frame(context: TextDraw, options: ScrambleOptions): undefined {
    const { surface } = context;
    if (!surface.input.precise) return;
    const time = context.timeMs + (context.ahead ?? 0),
      period = 1000 / options.changesPerSecond,
      glowAt = -0.5 + 2 * sineInOut((time / GLOW) % 1),
      width = Math.max(1, surface.width),
      leading = surface.input.mask.findIndex((cell) =>
        /[0-9٠-٩۰-۹]/.test(cell.character),
      );
    // Drawn last: between the others, each would push the marks after it into
    // the next element as the glow moves, and all of them would be redrawn.
    const lit: Dot[] = [];
    const unset = showsUnset(surface.input.mask);
    surface.input.mask.forEach((cell, i) => {
      const own = period * (0.75 + ((i * 7) % 5) / 10),
        step = Math.floor(time / own),
        k = sineInOut(clamp((time - step * own) / Math.min(200, own * 0.4)));
      const unit = leading >= 0 && /\p{L}/u.test(cell.character);
      const random = (step: number) =>
        unit
          ? cell.character
          : randomCharacter(
              cell.character,
              step * 83 + i + 1,
              i === leading ? 1 : 0,
            );
      // Merge the outgoing and incoming glyphs pixel by pixel.
      const pixels = new Map<string, Dot>();
      const add = (dot: Dot, weight: number) => {
        const key = `${dot.x},${dot.y}`,
          prior = pixels.get(key);
        pixels.set(key, {
          ...dot,
          opacity: (prior?.opacity ?? 0) + dot.opacity * weight,
        });
      };
      if (k < 1)
        glyph(cell, random(step - 1), (dot) => add(dot, 1 - k), 1, 0, 1, unset);
      glyph(cell, random(step), (dot) => add(dot, k), 1, 0, 1, unset);
      for (const dot of pixels.values()) {
        context.dot(dot);
        const d = ((dot.x / width) * 0.8 + 0.1 - glowAt) / 0.2,
          glow = d < -3.2 || d > 3.2 ? 0 : Math.exp(-d * d);
        if (glow * dot.opacity >= 0.02)
          lit.push({ ...dot, opacity: glow * dot.opacity, tone: 'accent' });
      }
    });
    lit.forEach(context.dot);
  },
});
export const labelPulseDefinition = /* @__PURE__ */ definition(
  'label-pulse',
  'idle',
  {
    still,
    frame(context: TextDraw, options: LabelPulseOptions): undefined {
      if (!context.surface.input.precise) return;
      const band =
        (((context.timeMs * options.travelPxPerSecond) / 1000) %
          (context.surface.width + 80)) -
        40;
      for (const cell of context.surface.input.mask)
        glyph(cell, cell.character, (dot) => {
          const light = Math.max(0, 1 - Math.abs(dot.x - band) / 32);
          context.dot({
            ...dot,
            opacity: dot.opacity * (0.25 + light * 0.75),
            tone: light > 0.3 ? 'accent' : 'base',
          });
        });
    },
  },
);
function span(surface: AnimationSurface<'text'>, options: TextHandoffOptions) {
  // Characters lock left to right across at most 460 ms (the spec's 42%).
  return Math.min(
    460,
    Math.max(0, surface.input.value.length - 1) * options.staggerMs,
  );
}
function length(
  surface: AnimationSurface<'text'>,
  options: TextHandoffOptions,
) {
  return span(surface, options) + options.reelMs + options.settleMs + 100;
}
export const lockDefinition = /* @__PURE__ */ Object.freeze({
  family: 'text' as const,
  phase: 'handoff' as const,
  id: 'dotquilt/lock',
  handoff: createTextHandoff,
  duration(surface: AnimationSurface<'text'>, options: TextHandoffOptions) {
    return surface.input.precise ? length(surface, options) : 150;
  },
  prepare(surface: AnimationSurface<'text'>, options: TextHandoffOptions) {
    return {
      span: span(surface, options),
      length: length(surface, options),
    };
  },
  frame(
    context: TextReveal<{ span: number; length: number }>,
    options: TextHandoffOptions,
  ): undefined {
    const { surface, progress: p, prepared } = context;
    if (!surface.input.precise) {
      context.reveal({ opacity: p });
      return;
    }
    // Recipe time is normalized to the captured total, including explicit duration overrides.
    const time = p * prepared.length;
    for (const dot of surface.source)
      context.dot({
        ...dot,
        opacity: dot.opacity * (1 - clamp(time / 100)),
      });
    surface.input.value.forEach((cell, i) => {
      const delay =
        surface.input.value.length > 1
          ? (prepared.span * i) / (surface.input.value.length - 1)
          : 0;
      const local = time - delay;
      if (local < 0) return;
      const settle = clamp((local - options.reelMs) / options.settleMs);
      const alpha = clamp((prepared.length - time) / 100);
      const lift = -Math.sin(settle * Math.PI) * 2 * options.pop * 5,
        size = 1 + Math.sin(settle * Math.PI) * options.pop;
      if (local < options.reelMs) {
        glyph(
          cell,
          randomCharacter(cell.character, Math.floor(local / 18) + i * 7),
          context.dot,
          alpha,
        );
        return;
      }
      // Lock: the last reel character eases into the real one (sine).
      const k = sineInOut(settle);
      if (k < 1)
        glyph(
          cell,
          randomCharacter(
            cell.character,
            Math.floor(options.reelMs / 18) + i * 7,
          ),
          context.dot,
          alpha * (1 - k),
          lift,
          size,
        );
      glyph(cell, cell.character, context.dot, alpha * k, lift, size);
    });
    // The real text fades in while the last characters lock, from when the
    // last one starts locking to the end, so glyphs and text overlap.
    const from = prepared.span + options.reelMs;
    context.reveal({
      opacity: clamp((time - from) / Math.max(1, prepared.length - from)),
      translateY: 2 * (1 - p),
    });
  },
});
function printHandoff() {
  return definition('print-text', 'handoff', {
    prepare: lockDefinition.prepare,
    duration(surface: AnimationSurface<'text'>, options: TextHandoffOptions) {
      return surface.input.precise ? 180 + length(surface, options) / 1.5 : 150;
    },
    frame(
      context: TextReveal<{ span: number; length: number }>,
      options: TextHandoffOptions,
    ): undefined {
      if (!context.surface.input.precise)
        return lockDefinition.frame(context, options);
      const p = context.progress;
      const time = (p * (180 + context.prepared.length / 1.5) - 180) * 1.5;
      lockDefinition.frame(
        {
          ...context,
          progress: time / context.prepared.length,
          reveal(frame) {
            context.reveal({
              ...frame,
              translateY: 2 * (1 - p),
              clipStart: clamp(time / context.prepared.length),
            });
          },
        },
        options,
      );
    },
  });
}
export const printDefinition = /* @__PURE__ */ printHandoff();
export const fadeDefinition = /* @__PURE__ */ definition(
  'text-fade',
  'handoff',
  {
    duration(
      _surface: AnimationSurface<'text'>,
      options: { duration: number },
    ) {
      return options.duration;
    },
    prepare() {
      return undefined;
    },
    frame(context: TextReveal<undefined>): undefined {
      const p = context.progress;
      for (const dot of context.surface.source)
        context.dot({ ...dot, opacity: dot.opacity * (1 - p) });
      context.reveal({ opacity: p });
    },
  },
);
export const defaultTextIdle = /* @__PURE__ */ Object.freeze({
  contractVersion: 1 as const,
  family: 'text' as const,
  phase: 'idle' as const,
  id: 'dotquilt/scramble',
  options: /* @__PURE__ */ Object.freeze({ changesPerSecond: 2 }),
  [brand]: scrambleDefinition,
});
export const defaultTextHandoff = /* @__PURE__ */ Object.freeze({
  contractVersion: 1 as const,
  family: 'text' as const,
  phase: 'handoff' as const,
  id: 'dotquilt/text/morph-wipe',
  options: /* @__PURE__ */ Object.freeze({
    travel: morphTiming.travel,
    wipeStart: morphTiming.wipeStart,
    edge: morphTiming.edge,
  }),
  [brand]: textMorphDefinition,
});

/** Sine in-out, the curve the spec gives marks and text locks. */
function sineInOut(p: number): number {
  return 0.5 - 0.5 * Math.cos(Math.PI * p);
}
