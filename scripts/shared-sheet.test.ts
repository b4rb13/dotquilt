import { expect, test } from 'bun:test';
import { sharedSheet } from './shared-sheet.js';

test('conditional rules that match are written once, after the rest', () => {
  const block = (rules: string) =>
    `@supports (width:round(down,1px,1px)){@media(forced-colors:none){${rules}}}`;
  expect(
    sharedSheet([
      `:host{color:red}${block(':host .a{mask:none}:host .b{top:0}')}`,
      `x-a{color:red}${block('x-a .a{mask:none}')}`,
      `x-a[mark]{left:0}${block('x-a .c{left:0}')}`,
    ]),
  ).toBe(
    `:host{color:red}\nx-a{color:red}\nx-a[mark]{left:0}\n${block(':host .a,x-a .a{mask:none}:host .b{top:0}x-a .c{left:0}')}`,
  );
});
