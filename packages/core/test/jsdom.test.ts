import { expect, test } from 'bun:test';

// Most apps run their component tests in jsdom. Its missing observers must not
// break them: loaders stand still there, and content swaps in at once.
test('every loader works in jsdom, without layout or observers', async () => {
  const run = Bun.spawn(['node', `${import.meta.dir}/fixtures/jsdom.mjs`], {
    stdout: 'pipe',
    stderr: 'pipe',
  });
  const [output, errors] = await Promise.all([
    new Response(run.stdout).text(),
    new Response(run.stderr).text(),
  ]);
  expect(errors).toBe('');
  expect(JSON.parse(output)).toEqual({
    steps: [
      'pending,pending',
      'ready,ready',
      'refreshing,refreshing',
      'ready,ready',
    ],
    problems: [],
  });
});
