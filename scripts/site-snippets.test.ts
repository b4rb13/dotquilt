import { expect, test } from 'bun:test';
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { relative, resolve } from 'node:path';

// The docs' TypeScript and React code against the packages' own types: a prop,
// a value or an import that doesn't exist fails here. Snippets leave out the
// app around them, so a name they don't define is fine.
const root = resolve(import.meta.dir, '..');
const docs = resolve(root, 'apps/site/src/content/docs');
const pages = [
  resolve(root, 'README.md'),
  ...readdirSync(resolve(root, 'packages')).map((name) =>
    resolve(root, `packages/${name}/README.md`),
  ),
  ...readdirSync(docs, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.mdx'))
    .map((file) => resolve(docs, file)),
  ...readdirSync(resolve(root, 'apps/site/src/prompts'))
    .filter((file) => file.endsWith('.md'))
    .map((file) => resolve(root, 'apps/site/src/prompts', file)),
];
const components = [
  'ChartLoader',
  'LoadingRegion',
  'SkeletonBlock',
  'SkeletonCircle',
  'SkeletonLine',
  'SkeletonText',
  'TableLoader',
  'TextLoader',
  'TypingDots',
];

/** Each package's entries, as paths to their sources. */
function sources() {
  const paths: Record<string, string[]> = {};
  for (const folder of ['core', 'react']) {
    const { name, exports } = JSON.parse(
      readFileSync(resolve(root, `packages/${folder}/package.json`), 'utf8'),
    ) as { name: string; exports: Record<string, { types?: string }> };
    for (const [entry, { types }] of Object.entries(exports))
      if (types?.startsWith('./dist/'))
        paths[name + entry.slice(1)] = [
          types
            .replace('./dist', resolve(root, `packages/${folder}/src`))
            .replace(/\.d\.ts$/, ''),
        ];
  }
  return paths;
}

interface Snippet {
  place: string;
  code: string;
}

function snippets(): Snippet[] {
  return pages.flatMap((page) => {
    const text = readFileSync(page, 'utf8');
    return [
      ...text.matchAll(
        /^([ \t]*)```(?:tsx|jsx|ts|js)\b[^\n]*\n([\s\S]*?)^[ \t]*```/gm,
      ),
    ].map(([, indent = '', body = ''], i) => {
      let code = body.replaceAll(new RegExp(`^${indent}`, 'gm'), '');
      if (/^\s*</.test(code)) code = `export const view = <>\n${code}</>;`;
      // Most snippets leave out the import of a component they show.
      const own = components.filter(
        (name) =>
          code.includes(`<${name}`) &&
          !new RegExp(`(import|function|const)[^;(=]*\\b${name}\\b`).test(code),
      );
      if (own.length)
        code = `import { ${own.join(', ')} } from '@dotquilt/react';\n${code}`;
      return {
        place: `${relative(root, page)}, code block ${i + 1}`,
        code: `${code}\nexport {};\n`,
      };
    });
  });
}

/** What the type checker says about Dotquilt in these snippets. */
function problems(list: readonly Snippet[]): string[] {
  const cache = resolve(root, '.artifacts');
  mkdirSync(cache, { recursive: true });
  const folder = mkdtempSync(resolve(cache, 'snippets-'));
  const run = (files: string[]) => {
    writeFileSync(
      resolve(folder, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: {
          target: 'ES2022',
          lib: ['ES2022', 'DOM', 'DOM.Iterable'],
          module: 'ESNext',
          moduleResolution: 'Bundler',
          jsx: 'react-jsx',
          strict: true,
          noImplicitAny: false,
          noEmit: true,
          skipLibCheck: true,
          types: [],
          paths: sources(),
        },
        files,
      }),
    );
    const { stdout } = Bun.spawnSync([
      process.execPath,
      resolve(root, 'node_modules/typescript/bin/tsc'),
      '--pretty',
      'false',
      '-p',
      folder,
    ]);
    return [
      ...stdout
        .toString()
        .matchAll(/([^\s/\\]+)\.tsx\(\d+,\d+\): error (TS\d+): (.*)/g),
    ].map(([, id = '', code = '', message = '']) => ({ id, code, message }));
  };
  try {
    let files = list.map(({ code }, i) => {
      writeFileSync(resolve(folder, `${i}.tsx`), code);
      return `${i}.tsx`;
    });
    // Diffs, and fragments with "…" in them, aren't whole code.
    const broken = new Set(
      run(files)
        .filter(({ code }) => /^TS(1\d{3}|17\d{3}|2657)$/.test(code))
        .map(({ id }) => `${id}.tsx`),
    );
    files = files.filter((file) => !broken.has(file));
    expect(files.length).toBeGreaterThan(list.length * 0.9);
    return run(files)
      .filter(
        ({ code, message }) =>
          // A wrong value, an unknown or missing prop, an unknown export.
          /^TS(2322|2353|2559|2739|2741|2769|2305|2724)$/.test(code) ||
          (/^TS(2307|2882)$/.test(code) &&
            /'(@dotquilt\/|dotquilt)[^.]*'/.test(message)),
      )
      .map(({ id, message }) => `${list[Number(id)]?.place}: ${message}`);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

test('the code in the docs fits the packages', () => {
  const list = snippets();
  expect(list.length).toBeGreaterThan(70);
  // Proof that a mistake is seen, in the same run.
  const wrong = [
    {
      place: 'prop',
      code: "import { TypingDots } from '@dotquilt/react';\nexport const a = <TypingDots dots={3} />;",
    },
    {
      place: 'value',
      code: 'import { LoadingRegion } from \'@dotquilt/react\';\nexport const a = <LoadingRegion state="done" placeholder={null} />;',
    },
    {
      place: 'import',
      code: "import { waves } from 'dotquilt/animations';\nexport { waves };",
    },
    { place: 'entry', code: "import 'dotquilt/spinner';" },
  ];
  const found = problems([...list, ...wrong]);
  const places = found.map((problem) => problem.split(': ')[0] ?? '');
  for (const { place } of wrong) expect(places).toContain(place);
  expect(
    found.filter((_, i) => !wrong.some(({ place }) => place === places[i])),
  ).toEqual([]);
}, 60_000);
