import { expect, test } from 'bun:test';
import { randomCharacter } from '../src/internal/text-definitions.js';

const through = (character: string) =>
  Array.from({ length: 60 }, (_, seed) => randomCharacter(character, seed));

test('a waiting letter keeps its case, in every alphabet that has one', () => {
  for (const small of ['a', 'é', 'п', 'λ', 'պ'])
    for (const shown of through(small)) {
      expect(shown).toBe(shown.toLowerCase());
      expect(shown).not.toBe(shown.toUpperCase());
    }
  for (const capital of ['A', 'É', 'П', 'Λ', 'Պ'])
    for (const shown of through(capital)) {
      expect(shown).toBe(shown.toUpperCase());
      expect(shown).not.toBe(shown.toLowerCase());
    }
});

test('a small letter changes into ones of about its own shape', () => {
  expect(new Set(through('l'))).toEqual(new Set('fijlrt'));
  expect(new Set(through('m'))).toEqual(new Set('mw'));
  expect(new Set(through('y'))).toEqual(new Set('gpqy'));
  // Accents are not drawn.
  expect(new Set(through('é'))).toEqual(new Set('aceosunvxz'));
});

test('digits stay digits, and signs stay as they are', () => {
  expect(new Set(through('7'))).toEqual(new Set('0123456789'));
  expect(through('٣').every((digit) => /[٠-٩]/.test(digit))).toBe(true);
  expect(new Set(through('%'))).toEqual(new Set('%'));
});
