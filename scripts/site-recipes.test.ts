import { expect, test } from 'bun:test';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { reactCode } from '../apps/site/src/components/examples/recipes';

// The chart code a visitor copies must type-check as it is. Only the visitor's
// own chart (`Line`, `Bars`, `Points`) is missing, so it is declared here.
test('the copied chart code compiles', async () => {
  const root = resolve(import.meta.dir, '..');
  const dir = await mkdtemp(resolve(root, 'examples/site/react/copied-'));
  try {
    for (const variant of ['line', 'bar', 'scatter'] as const)
      await writeFile(
        resolve(dir, `${variant}.tsx`),
        `${reactCode({
          id: variant,
          family: 'chart',
          demo: 'chart',
          title: 'Chart',
          description: '',
          variant,
        } as never)}\ndeclare const Line: (props: { data: unknown }) => null;\ndeclare const Bars: typeof Line;\ndeclare const Points: typeof Line;\n`,
      );
    const run = Bun.spawnSync(['bunx', 'tsc', '--noEmit', '-p', root], {
      cwd: root,
    });
    expect(run.stdout.toString()).toBe('');
    expect(run.exitCode).toBe(0);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, 60_000);
