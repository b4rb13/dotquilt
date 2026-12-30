import { expect, test } from 'bun:test';
import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

// Every problem a loader can report has its place on the troubleshooting
// page: the console warnings link to `#<code>` there.
const root = resolve(import.meta.dir, '..');

async function reportedCodes(): Promise<Set<string>> {
  const source = resolve(root, 'packages/core/src');
  // Passed to report() on its own or as one arm of a condition.
  const codes = new Set(['invalid-option', 'registration-conflict']);
  for (const file of await readdir(source, { recursive: true })) {
    if (!file.endsWith('.ts')) continue;
    const code = await readFile(resolve(source, file), 'utf8');
    for (const [, name = ''] of code.matchAll(
      /\breport\(\s*'([a-z]+(?:-[a-z]+)+)'/g,
    ))
      codes.add(name);
    for (const [, name = ''] of code.matchAll(/'(registration-[a-z]+)'/g))
      codes.add(name);
  }
  return codes;
}

test('the troubleshooting page explains every problem a loader reports', async () => {
  const page = await readFile(
    resolve(root, 'apps/site/src/content/docs/docs/guides/troubleshooting.mdx'),
    'utf8',
  );
  const codes = await reportedCodes();
  expect(codes.size).toBeGreaterThan(20);
  // A limit or a fallback has no warning, so a table row is enough.
  for (const code of codes)
    if (/limit|fallback/.test(code)) expect(page).toContain(`\`${code}\``);
    else expect(page).toContain(`\n### ${code}\n`);
});
