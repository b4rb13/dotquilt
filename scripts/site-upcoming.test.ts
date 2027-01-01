import { expect, test } from 'bun:test';
import { upcoming } from '../apps/site/src/lib/upcoming';

// The docs are live before a version is on npm, so a page that speaks of one
// says so (apps/site/src/lib/upcoming.ts).
test('a page about an option npm lacks says so, until it is out', () => {
  const page = 'Lines follow it from 0.5.0, and more from 0.6.';
  expect(upcoming(page, '0.4.0')).toContain('marks “from 0.5.0”');
  expect(upcoming(page, '0.5.1')).toContain('marks “from 0.6.0”');
  expect(upcoming(page, '0.6.0')).toBeUndefined();
  expect(upcoming('Nothing breaks from 1.0.', '0.4.0')).toBeUndefined();
});

test('the upgrade page says which step is not out yet', () => {
  const page = '### From 0.4 to 0.5\n\nText.\n\n### From 0.3 to 0.4\n';
  expect(upcoming(page, '0.4.0')).toContain('Version 0.5.0 isn’t out yet');
  expect(upcoming(page, '0.5.0')).toBeUndefined();
  expect(upcoming(page, '0.5.2')).toBeUndefined();
});
