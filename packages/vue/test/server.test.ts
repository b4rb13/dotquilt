import { expect, spyOn, test } from 'bun:test';
import { defineMark } from 'dotquilt/marks';
import { staticTableLayout } from 'dotquilt/wrapper';
import { type ComponentInternalInstance, createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import {
  ChartLoader,
  LoadingRegion,
  SkeletonBlock,
  SkeletonText,
  TableLoader,
  TextLoader,
  TypingDots,
} from '../dist/index.js';

const render = (node: () => ReturnType<typeof h>) =>
  renderToString(createSSRApp({ render: node }));
const styles = (html: string) =>
  [...html.matchAll(/<style\b([^>]*)>([\s\S]*?)<\/style>/g)].map((m) => ({
    attributes: m[1] ?? '',
    css: m[2] ?? '',
  }));

test('a skeleton renders its static drawing and pre-definition styles', async () => {
  const html = await render(() =>
    h(SkeletonText, { lines: 2, widths: [1, 0.4], mark: 'dash' }),
  );
  expect(html).toContain('<dotquilt-skeleton-text');
  expect(html).toContain('lines="2"');
  expect(html).toContain('motion="paused"');
  expect(html).toContain('aria-hidden="true"');
  expect(html).toContain('width="100%"');
  expect(html).toContain('width="40%"');
  expect(html).toContain('mark="dash"');
  const [base, marks] = styles(html);
  // Raw CSS, not HTML-escaped, and only before definition.
  expect(base?.css).toContain(
    'dotquilt-skeleton-text:is(:not(:defined),:state(unstyled))',
  );
  expect(base?.css).not.toContain('&gt;');
  expect(marks?.attributes).toContain('SkeletonText-marks');
});

test('options become first-render attributes, never serialized objects', async () => {
  const html = await render(() =>
    h('div', [
      h(TypingDots, { preset: { kind: 'typing', count: 5, speed: 0.7 } }),
      h(ChartLoader, { preset: { kind: 'chart', variant: 'scatter' } }),
      h(TableLoader, {
        columns: [{ kind: 'text' }, { kind: 'number', width: 0.3 }],
        rows: 3,
      }),
    ]),
  );
  expect(html.match(/class="dot"/g)).toHaveLength(5);
  expect(html).toContain('count="5"');
  expect(html).toContain('speed="0.7"');
  expect(html).toContain('variant="scatter"');
  expect(html).not.toContain('preset=');
  expect(html).not.toContain('columns=');
  expect(html).not.toContain('[object Object]');
  const layout = staticTableLayout(3, undefined, [
    { kind: 'text' },
    { kind: 'number', width: 0.3 },
  ]);
  expect(html.match(/<path /g)).toHaveLength(layout.parts.length);
});

test('a table takes its columns in their short form', async () => {
  const table = (
    columns: string | { kind: 'text' | 'date'; width?: number }[],
  ) => render(() => h(TableLoader, { rows: 2, columns }));
  const html = await table('text:2 date');
  expect(html).toContain('<path ');
  expect(html).toBe(
    await table([{ kind: 'text', width: 2 }, { kind: 'date' }]),
  );
});

test('a pending region shows its placeholder slot, inert and hidden', async () => {
  const html = await render(() =>
    h(
      LoadingRegion,
      { state: 'pending', 'aria-label': 'Revenue' },
      {
        placeholder: () => h(SkeletonText, { lines: 2 }),
        default: () => h('article', 'content'),
      },
    ),
  );
  expect(html).toContain('state="pending"');
  expect(html).toContain('data-presentation="pending"');
  expect(html).toContain('role="group"');
  expect(html).toContain('aria-label="Revenue"');
  expect(html).toMatch(
    /<div slot="placeholder" data-dotquilt-wrapper-slot aria-hidden="true" inert>/,
  );
  expect(html).not.toMatch(/<dotquilt-region[^>]*data-dotquilt-wrapper-empty/);
  expect(html).toContain('<article>content</article>');
  const empty = await render(() => h(LoadingRegion, { state: 'pending' }));
  expect(empty).toMatch(/<dotquilt-region[^>]*data-dotquilt-wrapper-empty/);
});

test('a pending text loader hides its value and masks with the slot text', async () => {
  const html = await render(() =>
    h(TextLoader, { state: 'pending' }, { default: () => '$12,400' }),
  );
  expect(html).toContain('mask="$12,400"');
  expect(html).toMatch(
    /<span data-dotquilt-text-content aria-hidden="true" inert>\$12,400<\/span>/,
  );
  const ready = await render(() =>
    h(TextLoader, { state: 'ready' }, { default: () => '$12,400' }),
  );
  expect(ready).toMatch(/<span data-dotquilt-text-content>\$12,400<\/span>/);
});

test('a line break in the slot breaks the mask too', async () => {
  const html = await render(() =>
    h(
      TextLoader,
      { state: 'pending' },
      { default: () => [h('b', 'Abovyan 12'), h('br'), 'Yerevan'] },
    ),
  );
  expect(html).toContain('mask="Abovyan 12\nYerevan"');
});

test('a style policy reaches the styles and the host', async () => {
  const inline = await render(() =>
    h(SkeletonText, { stylePolicy: { mode: 'inline', nonce: 'abc' } }),
  );
  expect(styles(inline)[0]?.attributes).toContain('nonce="abc"');
  expect(inline).toMatch(/<dotquilt-skeleton-text[^>]*nonce="abc"/);
  const external = await render(() =>
    h(SkeletonText, {
      stylePolicy: { mode: 'external', href: '/dotquilt/skeleton-text.css' },
    }),
  );
  expect(styles(external)).toHaveLength(0);
  expect(external).toContain(
    '<link rel="stylesheet" href="/dotquilt/skeleton-text.css"',
  );
  expect(external).toContain(
    'data-dotquilt-style-href="/dotquilt/skeleton-text.css"',
  );
});

test('an invalid style policy fails before any markup', async () => {
  await expect(
    render(() =>
      h(SkeletonText, {
        stylePolicy: { mode: 'external', href: 'javascript:alert(1)' },
      }),
    ),
  ).rejects.toThrow('Invalid style policy');
});

test('each component is one element, so page selectors like :first-child still find it', async () => {
  const html = await render(() =>
    h('div', { class: 'row' }, [
      h(SkeletonText, { lines: 2 }),
      h(TypingDots),
      h(LoadingRegion, { state: 'pending' }),
    ]),
  );
  // No style or link beside a host: they sit inside it, out of every slot.
  expect(html).toMatch(/^<div class="row"><dotquilt-skeleton-text/);
  expect(html).toContain('</dotquilt-skeleton-text><dotquilt-typing-dots');
  expect(html).toContain('</dotquilt-typing-dots><dotquilt-region');
  expect(html).toMatch(
    /<dotquilt-skeleton-text[^>]*><style slot="dotquilt-wrapper-style"/,
  );
});

// Custom marks (design/custom-marks.md) draw in the server markup with no
// JavaScript: whole tiles from a pattern, an id per instance from useId, and
// no style attribute for a strict CSP.
test('a custom mark draws in server markup with its own pattern ids', async () => {
  defineMark('vue-rim', {
    path: 'M12 1a11 11 0 1 1 0 22a11 11 0 1 1 0 -22Z',
    viewBox: '0 0 24 24',
  });
  const html = await render(() =>
    h('div', null, [
      h(SkeletonBlock, { mark: 'vue-rim' }),
      h(SkeletonBlock, { mark: 'vue-rim' }),
      h(SkeletonText, { mark: 'vue-rim', lines: 2 }),
      h(TypingDots, { mark: 'vue-rim' }),
      h(TableLoader, { mark: 'vue-rim' }),
    ]),
  );
  // Each host names the mark.
  expect(html.match(/\smark="vue-rim"/g)).toHaveLength(5);
  const ids = [...html.matchAll(/<pattern id="([^"]+)"/g)].map((m) => m[1]);
  // Two blocks, two text lines and a table.
  expect(ids).toHaveLength(5);
  expect(new Set(ids).size).toBe(5);
  for (const id of ids) {
    expect(id).toMatch(/^[\w-]+$/);
    expect(html).toContain(`fill="url(#${id})"`);
  }
  expect(html).toContain('font-size="18"');
  expect(
    html.match(/<svg data-dotquilt-mark="" aria-hidden="true" font-size="6"/g),
  ).toHaveLength(3);
  expect(html).not.toMatch(/\sstyle=/);
  expect(html).toContain('[data-mark]');
});

test("a chart's target selector is in the server HTML", async () => {
  expect(await render(() => h(ChartLoader, { target: '.line' }))).toContain(
    'target=".line"',
  );
  expect(await render(() => h(ChartLoader))).not.toContain('target=');
});

test("SkeletonText's fit is in the server HTML", async () => {
  expect(await render(() => h(SkeletonText, { fit: 'text' }))).toContain(
    'fit="text"',
  );
  expect(await render(() => h(SkeletonText))).not.toMatch(/ fit=/);
});

test('cycle takes a page or a counter as it is', async () => {
  const warn = spyOn(console, 'warn').mockImplementation(() => {});
  await render(() => h(LoadingRegion, { state: 'pending', cycle: 0 }));
  await render(() => h(TextLoader, { state: 'pending', cycle: 2 }));
  expect(warn).not.toHaveBeenCalled();
  warn.mockRestore();
});

test('the server’s attributes need no newer Vue', async () => {
  // Vue before 3.5.27 writes a `^` key as it is, so `mark` never arrived.
  const instances: ComponentInternalInstance[] = [];
  const app = createSSRApp({
    render: () => [
      h(SkeletonText, { mark: 'dash', fit: 'text' }),
      h(SkeletonBlock, { mark: 'dash' }),
      h(ChartLoader, { mark: 'dash', target: '.chart', bars: 4 }),
      h(TableLoader, { mark: 'dash' }),
      h(TextLoader, { mark: 'dash', state: 'pending' }),
      h(TypingDots, { mark: 'dash' }),
    ],
  });
  app.mixin({
    created() {
      instances.push(this.$);
    },
  });
  const html = await renderToString(app);
  expect(html.match(/ mark="dash"/g)).toHaveLength(6);
  const keys = instances.flatMap(({ subTree }) =>
    Object.keys(subTree?.props ?? {}),
  );
  expect(keys).toContain('mark');
  expect(keys.filter((key) => key.startsWith('^'))).toEqual([]);
});
