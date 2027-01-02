import { expect, test } from 'bun:test';
import { defineMark } from 'dotquilt/marks';
import { staticTableLayout } from 'dotquilt/wrapper';
import { createRawSnippet } from 'svelte';
import { render } from 'svelte/server';
import {
  ChartLoader,
  LoadingRegion,
  SkeletonText,
  TableLoader,
  TextLoader,
  TypingDots,
} from '../dist/index.js';
import CustomMarks from './CustomMarks.svelte';

const html = (component: unknown, props: Record<string, unknown> = {}) =>
  // biome-ignore lint/suspicious/noExplicitAny: any component, any props
  render(component as any, { props }).body.replace(/<!--[^>]*-->/g, '');
const styles = (markup: string) =>
  [...markup.matchAll(/<style\b([^>]*)>([\s\S]*?)<\/style>/g)].map((m) => ({
    attributes: m[1] ?? '',
    css: m[2] ?? '',
  }));
const snippet = (markup: string) =>
  createRawSnippet(() => ({ render: () => markup }));

test('a skeleton renders its static drawing and pre-definition styles', () => {
  const markup = html(SkeletonText, {
    lines: 2,
    widths: [1, 0.4],
    mark: 'dash',
  });
  expect(markup).toMatch(/^<dotquilt-skeleton-text/);
  expect(markup).toContain('lines="2"');
  expect(markup).toContain('motion="paused"');
  expect(markup).toContain('aria-hidden="true"');
  expect(markup).toContain('width="100%"');
  expect(markup).toContain('width="40%"');
  expect(markup).toContain('mark="dash"');
  const [base, marks] = styles(markup);
  expect(base?.attributes).toContain('slot="dotquilt-wrapper-style"');
  expect(base?.css).toContain(
    'dotquilt-skeleton-text:is(:not(:defined),:state(unstyled))',
  );
  expect(base?.css).not.toContain('&gt;');
  expect(marks?.attributes).toContain('SkeletonText-marks');
});

test('options become first-render attributes, never serialized objects', () => {
  const markup = [
    html(TypingDots, { preset: { kind: 'typing', count: 5, speed: 0.7 } }),
    html(ChartLoader, { preset: { kind: 'chart', variant: 'scatter' } }),
    html(TableLoader, {
      columns: [{ kind: 'text' }, { kind: 'number', width: 0.3 }],
      rows: 3,
    }),
  ].join('');
  expect(markup.match(/class="dot"/g)).toHaveLength(5);
  expect(markup).toContain('count="5"');
  expect(markup).toContain('speed="0.7"');
  expect(markup).toContain('variant="scatter"');
  expect(markup).not.toContain('preset=');
  expect(markup).not.toContain('columns=');
  expect(markup).not.toContain('[object Object]');
  const layout = staticTableLayout(3, undefined, [
    { kind: 'text' },
    { kind: 'number', width: 0.3 },
  ]);
  expect(markup.match(/<path /g)).toHaveLength(layout.parts.length);
});

test('a table takes its columns in their short form', () => {
  const markup = html(TableLoader, { rows: 2, columns: 'text:2 date' });
  expect(markup).toContain('<path ');
  expect(markup).toBe(
    html(TableLoader, {
      rows: 2,
      columns: [{ kind: 'text', width: 2 }, { kind: 'date' }],
    }),
  );
});

test('a pending region shows its placeholder slot, inert and hidden', () => {
  const markup = html(LoadingRegion, {
    state: 'pending',
    'aria-label': 'Revenue',
    placeholder: snippet('<i>marks</i>'),
    children: snippet('<article>content</article>'),
  });
  expect(markup).toContain('state="pending"');
  expect(markup).toContain('data-presentation="pending"');
  expect(markup).toContain('role="group"');
  expect(markup).toContain('aria-label="Revenue"');
  expect(markup).toMatch(
    /<div slot="placeholder" data-dotquilt-wrapper-slot="" aria-hidden="true" inert[^>]*>\s*<i>marks<\/i>/,
  );
  expect(markup).not.toMatch(
    /<dotquilt-region[^>]*data-dotquilt-wrapper-empty/,
  );
  expect(markup).toContain('<article>content</article>');
  const empty = html(LoadingRegion, { state: 'pending' });
  expect(empty).toMatch(/<dotquilt-region[^>]*data-dotquilt-wrapper-empty/);
});

test('a pending text loader hides its value and shows its mask', () => {
  const markup = html(TextLoader, {
    state: 'pending',
    mask: '$00,000',
    children: snippet('<span>$12,400</span>'),
  });
  expect(markup).toContain('mask="$00,000"');
  expect(markup).toMatch(/<span slot="placeholder"[^>]*>\$00,000<\/span>/);
  expect(markup).toMatch(
    /<span data-dotquilt-text-content="" aria-hidden="true" inert[^>]*>/,
  );
  const ready = html(TextLoader, { state: 'ready', mask: '$00,000' });
  expect(ready).toMatch(/<span data-dotquilt-text-content="">/);
});

test('a style policy reaches the styles and the host', () => {
  const inline = html(SkeletonText, {
    stylePolicy: { mode: 'inline', nonce: 'abc' },
  });
  expect(styles(inline)[0]?.attributes).toContain('nonce="abc"');
  expect(inline).toMatch(/<dotquilt-skeleton-text[^>]*nonce="abc"/);
  const external = html(SkeletonText, {
    stylePolicy: { mode: 'external', href: '/dotquilt/skeleton-text.css' },
  });
  expect(styles(external)).toHaveLength(0);
  expect(external).toContain(
    '<link rel="stylesheet" href="/dotquilt/skeleton-text.css"',
  );
  expect(external).toContain(
    'data-dotquilt-style-href="/dotquilt/skeleton-text.css"',
  );
});

test('an invalid style policy fails before any markup', () => {
  expect(() =>
    html(SkeletonText, {
      stylePolicy: { mode: 'external', href: 'javascript:alert(1)' },
    }),
  ).toThrow('Invalid style policy');
});

// Custom marks (design/custom-marks.md) draw in the server markup with no
// JavaScript: whole tiles from a pattern, an id per instance from
// $props.id(), and no style attribute for a strict CSP.
test('a custom mark draws in server markup with its own pattern ids', () => {
  defineMark('svelte-rim', {
    path: 'M12 1a11 11 0 1 1 0 22a11 11 0 1 1 0 -22Z',
    viewBox: '0 0 24 24',
  });
  const markup = html(CustomMarks, { mark: 'svelte-rim' });
  // Each host names the mark.
  expect(markup.match(/\smark="svelte-rim"/g)).toHaveLength(5);
  const ids = [...markup.matchAll(/<pattern id="([^"]+)"/g)].map((m) => m[1]);
  // Two blocks, two text lines and a table.
  expect(ids).toHaveLength(5);
  expect(new Set(ids).size).toBe(5);
  for (const id of ids) {
    expect(id).toMatch(/^[\w-]+$/);
    expect(markup).toContain(`fill="url(#${id})"`);
  }
  expect(markup).toContain('font-size="18"');
  expect(
    markup.match(
      /<svg data-dotquilt-mark="" aria-hidden="true" font-size="6"/g,
    ),
  ).toHaveLength(3);
  expect(markup).not.toMatch(/\sstyle=/);
  expect(markup).toContain('[data-mark]');
});

test("a chart's target selector is in the server HTML", () => {
  expect(html(ChartLoader, { target: '.line' })).toContain('target=".line"');
  expect(html(ChartLoader, {})).not.toContain('target=');
});

test("SkeletonText's fit is in the server HTML", () => {
  expect(html(SkeletonText, { fit: 'text' })).toContain('fit="text"');
  expect(html(SkeletonText, {})).not.toMatch(/ fit=/);
});
