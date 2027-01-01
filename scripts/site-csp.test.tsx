import { expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import {
  ChartLoader,
  LoadingRegion,
  SkeletonBlock,
  SkeletonCircle,
  SkeletonLine,
  SkeletonText,
  TableLoader,
  TextLoader,
  TypingDots,
} from '@dotquilt/react';
import { renderToString } from 'react-dom/server';
import { reactStyleHashes } from '../examples/site/react-style-hashes.js';
import { styleHashes } from '../examples/site/style-hashes.js';

// The CSP guide's hash lists, against what the React package really renders.
test('the documented hashes allow every style in React server HTML', () => {
  const allowed = new Set([...styleHashes, ...reactStyleHashes]);
  const html = renderToString(
    <>
      <LoadingRegion
        aria-label="Team"
        state="pending"
        placeholder={<SkeletonText />}
      />
      <SkeletonBlock />
      <SkeletonBlock mark="square" />
      <SkeletonLine mark="dash" />
      <SkeletonCircle />
      <TypingDots />
      <TextLoader aria-label="Open" state="pending" mask="00">
        42
      </TextLoader>
      <ChartLoader />
      <TableLoader />
    </>,
  );
  let styles = 0;
  for (const [, css = ''] of html.matchAll(
    /<style[^>]*>([\s\S]*?)<\/style>/g,
  )) {
    styles++;
    const text = css
      .replaceAll('&gt;', '>')
      .replaceAll('&quot;', '"')
      .replaceAll('&#x27;', "'")
      .replaceAll('&amp;', '&');
    const hash = createHash('sha256').update(text).digest('base64');
    expect(allowed.has(`'sha256-${hash}'`), text.slice(0, 80)).toBe(true);
  }
  expect(styles).toBeGreaterThan(8);
});
