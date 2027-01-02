import { expect, test } from 'bun:test';
import type { AnimationSurface, Dot, GlyphCell } from '../src/animations.js';
import { definitionOf } from '../src/internal/binding.js';
import { glyph } from '../src/internal/text-glyphs.js';
import type { Travel } from '../src/internal/text-morph.js';
import { morphWipe } from '../src/text-animations.js';

test('a digit takes no marks from the wide block beside it', () => {
  const cells: GlyphCell[] = [
    { character: '5', bounds: { x: 0, y: 0, width: 20, height: 28 } },
    { character: 'น', bounds: { x: 30, y: 0, width: 140, height: 28 } },
  ];
  const source: Dot[] = [];
  for (const cell of cells)
    glyph(cell, cell.character, (dot) => source.push(dot));
  const travels = definitionOf(morphWipe()).prepare?.({
    width: 170,
    source,
    input: { precise: true, value: cells },
  } as unknown as AnimationSurface<'text'>) as readonly Travel[];
  expect(travels.length).toBe(source.length);
  for (const { from, to } of travels) expect(to).toEqual(from);
});
