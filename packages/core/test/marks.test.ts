import { expect, test } from 'bun:test';
import { defineMark } from '../src/marks';
import { renderStatic } from '../src/server';
import { LoaderConfigurationError } from '../src/types';

test('static markup carries dash and square marks, omits the default dot and rejects others', () => {
  expect(renderStatic({ kind: 'skeleton-block', mark: 'dash' })).toStartWith(
    '<dotquilt-skeleton-block mark="dash"',
  );
  expect(renderStatic({ kind: 'table-loader', mark: 'square' })).toStartWith(
    '<dotquilt-table-loader mark="square"',
  );
  expect(renderStatic({ kind: 'skeleton-line', mark: 'dot' })).not.toContain(
    'mark=',
  );
  expect(
    renderStatic({
      kind: 'region',
      state: 'pending',
      placeholder: { kind: 'skeleton-text', mark: 'dash' },
    }),
  ).toContain('<dotquilt-skeleton-text mark="dash"');
  expect(() =>
    renderStatic({ kind: 'chart-loader', mark: 'star' as never }),
  ).toThrow(LoaderConfigurationError);
});

test('static mark rules ship only with markup that draws squares or dashes', () => {
  for (const kind of [
    'skeleton-block',
    'skeleton-line',
    'skeleton-circle',
    'skeleton-text',
    'typing-dots',
    'text-loader',
    'chart-loader',
  ] as const) {
    const description = kind === 'text-loader' ? { kind, text: 0 } : { kind };
    expect(renderStatic(description)).not.toContain('[mark=');
    for (const mark of ['dash', 'square'] as const)
      expect(renderStatic({ ...description, mark })).toContain(
        `[mark=${mark}]`,
      );
  }
});

// Custom marks (design/custom-marks.md). The registry is shared by the whole
// test run, so each test defines its own names.
const rim = {
  path: 'M12 1a11 11 0 1 1 0 22a11 11 0 1 1 0 -22ZM12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0 -17Z',
  viewBox: '0 0 24 24',
} as const;

function codeOf(run: () => unknown): string | undefined {
  try {
    run();
  } catch (error) {
    return error instanceof LoaderConfigurationError ? error.code : 'other';
  }
  return undefined;
}

test('defineMark returns the name and accepts the documented options', () => {
  expect(defineMark('unit-ok', rim)).toBe('unit-ok');
  expect(
    defineMark('unit-ok-all', {
      path: 'M0 0L4 0L4 4Z',
      viewBox: [0, 0, 4, 4],
      size: 32,
      gap: 2,
      fillRule: 'evenodd',
    }),
  ).toBe('unit-ok-all');
  expect(
    defineMark('unit-ok-commas', { ...rim, viewBox: '0,0,24,24', size: 4 }),
  ).toBe('unit-ok-commas');
});

test('defineMark rejects names that are not lowercase tokens or are built in', () => {
  for (const name of [
    '',
    'Rim',
    '1rim',
    '-rim',
    'rim_2',
    'rim mark',
    'r'.repeat(33),
    'dot',
    'dash',
    'square',
  ])
    expect([name, codeOf(() => defineMark(name, rim))]).toEqual([
      name,
      'invalid-mark',
    ]);
  expect(codeOf(() => defineMark('r'.repeat(32), rim))).toBeUndefined();
});

test('defineMark accepts SVG path data only, never markup or URLs', () => {
  for (const path of [
    '',
    'L0 0',
    '<path d="M0 0"/>',
    'M0 0" onload="alert(1)',
    'M0 0 url(#x)',
    'M0 0;color:red',
    `M0 0${' 1'.repeat(2048)}`,
    42,
  ])
    expect(
      codeOf(() => defineMark('unit-path', { ...rim, path: path as string })),
    ).toBe('invalid-mark');
  expect(codeOf(() => defineMark('unit-path', rim))).toBeUndefined();
});

test('defineMark checks the viewBox, size, gap and fill rule, and refuses unknown options', () => {
  const bad: Record<string, unknown>[] = [
    { viewBox: '0 0 24' },
    { viewBox: '0 0 0 24' },
    { viewBox: [0, 0, 24, -1] },
    { viewBox: 'a b c d' },
    { viewBox: [0, 0, Number.NaN, 24] },
    { size: 3 },
    { size: 33 },
    { size: '12' },
    { size: Number.NaN },
    { gap: 1 },
    { gap: 33 },
    { fillRule: 'inherit' },
    { color: 'red' },
    { stroke: 'black' },
  ];
  for (const change of bad)
    expect([
      change,
      codeOf(() => defineMark('unit-bad', { ...rim, ...change } as never)),
    ]).toEqual([change, 'invalid-mark']);
  expect(codeOf(() => defineMark('unit-bad', null as never))).toBe(
    'invalid-mark',
  );
});

test('defining a name again is a no-op with the same definition and an error with another', () => {
  defineMark('unit-again', rim);
  expect(defineMark('unit-again', { ...rim })).toBe('unit-again');
  // The same drawing, written another way, is the same definition.
  expect(
    defineMark('unit-again', { ...rim, viewBox: [0, 0, 24, 24], size: 12 }),
  ).toBe('unit-again');
  expect(codeOf(() => defineMark('unit-again', { ...rim, size: 16 }))).toBe(
    'mark-redefined',
  );
  expect(codeOf(() => defineMark('unit-again', { ...rim, gap: 8 }))).toBe(
    'mark-redefined',
  );
});

test('static markup draws a defined custom mark and refuses an undefined one', () => {
  expect(
    codeOf(() => renderStatic({ kind: 'skeleton-block', mark: 'unit-nope' })),
  ).toBe('invalid-option');
  defineMark('unit-static', rim);
  const block = renderStatic({ kind: 'skeleton-block', mark: 'unit-static' });
  expect(block).toStartWith('<dotquilt-skeleton-block mark="unit-static"');
  // Tiles of 12 px marks 6 px apart: an 18 px pitch, as the svg's font size.
  expect(block).toContain(
    '<span data-dotquilt-static data-mark="unit-static"><svg data-dotquilt-mark="" aria-hidden="true" font-size="18"><defs><pattern id="dotquilt-mark-s-',
  );
  expect(block).toContain(
    'patternUnits="userSpaceOnUse" width="18" height="18">',
  );
  expect(block).toContain(
    `<path d="${rim.path}" fill-rule="nonzero" transform="translate(9 9) scale(0.5) translate(-12 -12)">`,
  );
  // The rect fills from its own pattern.
  const id = /<pattern id="([^"]+)"/.exec(block)?.[1];
  expect(block).toContain(
    `<rect width="100%" height="100%" fill="url(#${id})">`,
  );
  // Each render has its own ids: a page may hold several.
  const again = renderStatic({ kind: 'skeleton-block', mark: 'unit-static' });
  expect(/<pattern id="([^"]+)"/.exec(again)?.[1]).not.toBe(id);
  // No style attribute anywhere, for a strict CSP (style-src-attr 'none').
  for (const kind of [
    'skeleton-block',
    'skeleton-line',
    'skeleton-circle',
    'skeleton-text',
    'typing-dots',
    'chart-loader',
  ] as const)
    expect(renderStatic({ kind, mark: 'unit-static' })).not.toMatch(/\sstyle=/);
});

test('static text lines and typing dots draw a custom mark', () => {
  defineMark('unit-parts', { ...rim, size: 10, gap: 4 });
  const text = renderStatic({ kind: 'skeleton-text', mark: 'unit-parts' });
  const lines = [...text.matchAll(/<svg[^>]*data-dotquilt-static-line[^>]*>/g)];
  expect(lines.length).toBeGreaterThan(0);
  for (const [line] of lines) {
    expect(line).toContain('data-mark="unit-parts"');
    expect(line).toContain('font-size="14"');
  }
  const ids = [...text.matchAll(/<pattern id="([^"]+)"/g)].map((m) => m[1]);
  expect(ids).toHaveLength(lines.length);
  expect(new Set(ids).size).toBe(ids.length);

  const typing = renderStatic({ kind: 'typing-dots', mark: 'unit-parts' });
  const dots = [
    ...typing.matchAll(/<i class="dot" data-mark="unit-parts"><svg ([^>]*)>/g),
  ];
  expect(dots).toHaveLength(3);
  for (const [, attributes] of dots)
    expect(attributes).toBe(
      'data-dotquilt-mark="" aria-hidden="true" font-size="4" width="10" height="10" viewBox="0 0 10 10"',
    );
});

test('custom mark rules ship only with markup that draws one; dots stay as they were', () => {
  defineMark('unit-rules', rim);
  for (const kind of [
    'skeleton-block',
    'skeleton-line',
    'skeleton-circle',
    'skeleton-text',
    'typing-dots',
    'chart-loader',
  ] as const) {
    const dots = renderStatic({ kind });
    expect(dots).not.toContain('data-dotquilt-mark');
    expect(dots).not.toContain('data-mark');
    // Shared rules for any custom mark, never one per mark.
    const custom = renderStatic({ kind, mark: 'unit-rules' });
    expect(custom).toContain('[data-mark]');
    expect(custom).not.toContain('unit-rules]');
  }
});

test('TextLoader draws text with its own marks: a custom name is not refused', () => {
  defineMark('unit-text', rim);
  const html = renderStatic({
    kind: 'text-loader',
    text: 'Hi',
    mark: 'unit-text' as never,
  });
  expect(html).not.toContain('data-dotquilt-mark');
});
