import { expect, test } from 'bun:test';
import { defineMark } from 'dotquilt/marks';
import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import {
  ChartLoader,
  LoadingRegion,
  SkeletonBlock,
  SkeletonText,
  TableLoader,
  TextLoader,
  TypingDots,
} from '../dist/index.js';
import {
  reactRegionStyles,
  reactSkeletonStyles,
  reactTypingStyles,
} from '../dist/server.js';

function styleElements(html: string) {
  return [...html.matchAll(/<style\b([^>]*)>([\s\S]*?)<\/style>/g)].map(
    (m) => ({ attributes: m[1] ?? '', css: m[2] ?? '' }),
  );
}

test('SSR derives geometry from local presets without serializing configuration or request state', () => {
  const typing = renderToString(
    h(TypingDots, { preset: { kind: 'typing', count: 5, speed: 0.7 } }),
  );
  expect(typing.match(/class="dot"/g)).toHaveLength(5);
  expect(typing).toContain('count="5"');
  expect(typing).toContain('motion="paused"');
  expect(typing).not.toContain('preset=');
  const chart = renderToString(
    h(ChartLoader, { preset: { kind: 'chart', variant: 'scatter' } }),
  );
  expect(chart).toContain('variant="scatter"');
  const region = renderToString(
    h(
      LoadingRegion,
      {
        preset: { kind: 'region', timing: { duration: 700 } },
        state: 'pending',
      },
      'content',
    ),
  );
  expect(region).not.toContain('700');
  expect(region).toContain('state="pending"');
});

test('TextLoader takes its first mask from text in inline elements', () => {
  const html = renderToString(
    h(
      TextLoader,
      { state: 'pending' },
      h('strong', null, '12'),
      ' of ',
      30,
      h('br'),
      false,
      h('a', { href: '#' }, ['all ', h('b', { key: 'b' }, 'rows')]),
    ),
  );
  expect(html).toContain('mask="12 of 30\nall rows"');
});

test('TextLoader SSR preserves zero/escaped text and bounds the decorative long-text footprint', () => {
  expect(
    renderToString(h(TextLoader, { state: 'pending', mask: '000' }, 0)),
  ).toContain('>0</span>');
  expect(renderToString(h(TextLoader, null, '<b>&'))).toContain(
    '&lt;b&gt;&amp;',
  );
  const value = 'x'.repeat(10000);
  const html = renderToString(h(TextLoader, { state: 'pending' }, value));
  expect(html.split(value)).toHaveLength(2);
  expect(html.length - value.length).toBeLessThan(8192);
  expect(html).toMatch(
    /data-dotquilt-text-content="" data-dotquilt-react-host="[^"]+" aria-hidden="true" inert=""/,
  );
});

test('normal SSR is static, escaped and keeps available content in application-owned light DOM', () => {
  const html = renderToString(
    h(
      LoadingRegion,
      {
        state: 'pending',
        cycle: '<request>',
        placeholder: h(SkeletonBlock),
        'aria-label': 'Account',
      },
      h('input', { defaultValue: '<value>' }),
    ),
  );
  expect(html).toContain('state="pending"');
  expect(html).toContain('motion="paused"');
  expect(html).not.toContain('cycle=');
  expect(html).toContain('data-dotquilt-static');
  expect(html).toContain('value="&lt;value&gt;"');
  expect(html).not.toContain('inert="">' + '<input');
  expect(html).not.toContain('shadowrootmode');
});
test('independent server renders do not share style authorization or loading state', async () => {
  const [a, b] = await Promise.all(
    ['A', 'B'].map(async (nonce) =>
      renderToString(
        h(
          LoadingRegion,
          {
            state: nonce === 'A' ? 'pending' : 'ready',
            stylePolicy: { mode: 'inline', nonce },
          },
          nonce,
        ),
      ),
    ),
  );
  expect(a).toContain('nonce="A"');
  expect(a).not.toContain('nonce="B"');
  expect(b).toContain('state="ready"');
  expect(b).not.toContain('nonce="A"');
});
test('unsafe initial style policies fail before emitting a stylesheet; external styles have no inline CSS', () => {
  expect(() =>
    renderToString(
      h(SkeletonBlock, {
        stylePolicy: { mode: 'external', href: 'javascript:alert(1)' },
      }),
    ),
  ).toThrow('Invalid style policy');
  const html = renderToString(
    h(SkeletonBlock, {
      stylePolicy: { mode: 'external', href: '/skeleton.css' },
    }),
  );
  expect(html).toContain('href="/skeleton.css"');
  expect(html).not.toContain('<style');
});

test('ready zero and empty outcomes are not replaced by loading markup', () => {
  const zero = renderToString(h(LoadingRegion, null, 0));
  const empty = renderToString(h(LoadingRegion, null, ''));
  expect(zero).toContain('>0</dotquilt-region>');
  expect(zero).toContain('state="ready"');
  expect(empty).toContain('state="ready"');
  expect(empty).not.toContain('slot="placeholder"');
});

test('ChartLoader SSR is decorative and never samples or serializes a provider, preset or animation', () => {
  let called = 0;
  const html = renderToString(
    h(
      LoadingRegion,
      {
        state: 'pending',
        placeholder: h(ChartLoader, {
          variant: 'bar',
          targetProvider: () => {
            called++;
            return null;
          },
        }),
      },
      h('button', { type: 'button' }, 'Actual chart'),
    ),
  );
  expect(called).toBe(0);
  expect(html).toContain('variant="bar"');
  expect(html).toContain('aria-hidden="true"');
  expect(html).toContain('Actual chart');
  expect(html).not.toContain('targetProvider');
});

test('repeated loaders share one inline stylesheet per component, with the exact CSS that CSP hashes authorize', () => {
  const html = renderToString(
    h(
      'div',
      null,
      h(SkeletonBlock),
      h(SkeletonBlock),
      h(SkeletonBlock),
      h(TypingDots),
      h(TypingDots),
      h(
        LoadingRegion,
        { state: 'pending', placeholder: h(SkeletonBlock) },
        'a',
      ),
      h(
        LoadingRegion,
        { state: 'pending', placeholder: h(SkeletonBlock) },
        'b',
      ),
    ),
  );
  expect(styleElements(html).map((s) => s.css)).toEqual([
    reactSkeletonStyles.join('\n'),
    reactTypingStyles.join('\n'),
    reactRegionStyles.join('\n'),
  ]);
});

test('nonce styles stay one per loader, because React 19.0 cannot put a nonce on a shared stylesheet', () => {
  const html = renderToString(
    h(
      'div',
      null,
      ...[1, 2, 3].map((key) =>
        h(SkeletonBlock, {
          key,
          stylePolicy: { mode: 'inline', nonce: 'n' },
        }),
      ),
    ),
  );
  const styles = styleElements(html);
  expect(styles).toHaveLength(3);
  expect(styles.every((s) => s.attributes.includes('nonce="n"'))).toBe(true);
});

test('mark passes through to the server-rendered host', () => {
  expect(renderToString(h(SkeletonBlock, { mark: 'dash' }))).toContain(
    'mark="dash"',
  );
  expect(renderToString(h(TypingDots, { mark: 'square' }))).toContain(
    'mark="square"',
  );
});

// Custom marks (design/custom-marks.md) draw in the server markup with no
// JavaScript: whole tiles from a pattern, an id per instance from useId, and
// no style attribute for a strict CSP.
test('a custom mark draws in server markup with its own pattern ids', () => {
  defineMark('react-rim', {
    path: 'M12 1a11 11 0 1 1 0 22a11 11 0 1 1 0 -22Z',
    viewBox: '0 0 24 24',
  });
  const html = renderToString(
    h(
      'div',
      null,
      h(SkeletonBlock, { mark: 'react-rim' }),
      h(SkeletonBlock, { mark: 'react-rim' }),
      h(SkeletonText, { mark: 'react-rim', lines: 2 }),
      h(TypingDots, { mark: 'react-rim' }),
      h(TableLoader, { mark: 'react-rim' }),
    ),
  );
  // Each host names the mark.
  expect(html.match(/\smark="react-rim"/g)).toHaveLength(5);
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
  // The shared custom-mark rules ship with it.
  expect(html).toContain('[data-mark]');
});

test("a chart's target selector is in the server HTML", () => {
  expect(renderToString(h(ChartLoader, { target: '.line' }))).toContain(
    'target=".line"',
  );
  expect(renderToString(h(ChartLoader))).not.toContain('target=');
});

test("SkeletonText's fit is in the server HTML", () => {
  expect(renderToString(h(SkeletonText, { fit: 'text' }))).toContain(
    'fit="text"',
  );
  expect(renderToString(h(SkeletonText))).not.toMatch(/ fit=/);
});
