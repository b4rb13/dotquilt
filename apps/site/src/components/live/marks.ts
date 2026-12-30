/** The custom marks the playground offers, drawn from SVG paths. */
import { defineMark } from 'dotquilt/marks';

export const customMarks = {
  star: 'M12 0c1 8 4 11 12 12-8 1-11 4-12 12-1-8-4-11-12-12 8-1 11-4 12-12Z',
  leaf: 'M2 22C1 9 9 1 22 2c1 13-7 21-20 20Z',
} as const;
export type CustomMark = keyof typeof customMarks;
const shape = { viewBox: '0 0 24 24', size: 10, gap: 5 } as const;

export const isCustom = (mark: string | undefined): mark is CustomMark =>
  mark !== undefined && mark in customMarks;

for (const [name, path] of Object.entries(customMarks))
  defineMark(name, { path, ...shape });

/** The code that defines one, for the examples a visitor copies. */
export const markCode = (mark: CustomMark) =>
  `const ${mark} = defineMark('${mark}', {
  path: '${customMarks[mark]}',
  viewBox: '${shape.viewBox}',
  size: ${shape.size},
  gap: ${shape.gap},
});`;
