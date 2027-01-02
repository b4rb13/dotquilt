import { expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';

// Every attribute the docs write on a component exists: in plain HTML, Vue,
// Svelte and Angular, where no type check reads the docs. React's are checked
// with their values in site-snippets.test.ts.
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

const kebab = (name: string) =>
  name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

interface Declaration {
  tagName?: string;
  attributes?: { name: string }[];
  members?: { kind: string; name: string }[];
  events?: { name: string }[];
}
/** What each tag takes, by its HTML name. */
const known = new Map<string, Set<string>>();
for (const { declarations } of (
  JSON.parse(
    readFileSync(
      resolve(root, 'packages/core/dist/custom-elements.json'),
      'utf8',
    ),
  ) as { modules: { declarations?: Declaration[] }[] }
).modules)
  for (const { tagName, attributes, members, events } of declarations ?? [])
    if (tagName)
      known.set(
        tagName,
        new Set([
          ...(attributes ?? []).map(({ name }) => name),
          ...(members ?? [])
            .filter(({ kind }) => kind === 'field')
            .map(({ name }) => kebab(name)),
          ...(events ?? []).map(({ name }) => name.replace('dotquilt-', '')),
        ]),
      );

/** `LoadingRegion` → `dotquilt-region`. */
const tagOf = (name: string) =>
  name.startsWith('dotquilt-')
    ? name
    : name === 'LoadingRegion'
      ? 'dotquilt-region'
      : `dotquilt${kebab(name)}`;

/** The framework's own: a spread, a directive, Alpine's `x-effect`, or "…". */
const syntax =
  /^(…|\{\.\.\..*\}|v-.+|x-.+|dotquiltPlaceholder|panelPlaceholder)$/;

let opened = 0;
let read = 0;
function unknown(text: string, place: string): string[] {
  const found: string[] = [];
  for (const [, , language = '', code = ''] of text.matchAll(
    /^([ \t]*)```([\w-]+)[^\n]*\n([\s\S]*?)^[ \t]*```/gm,
  )) {
    if (/^(tsx|jsx|css|sh|json|diff)$/.test(language)) continue;
    opened += [...code.matchAll(/<([A-Z]\w+|dotquilt-[a-z-]+)/g)].filter(
      ([, name = '']) => known.has(tagOf(name)),
    ).length;
    for (const [, name = '', body = ''] of code.matchAll(
      /<([A-Z]\w+|dotquilt-[a-z-]+)((?:\s+[^\s=>/]+(?:=(?:"[^"]*"|'[^']*'|\$?\{(?:[^{}]|\{[^{}]*\})*\}|[^\s>"'{]+))?)*)\s*\/?>/g,
    )) {
      const takes = known.get(tagOf(name));
      if (!takes) continue;
      read++;
      for (const [, written = ''] of body.matchAll(
        /\s([^\s=>/]+)(?:=(?:"[^"]*"|'[^']*'|\$?\{(?:[^{}]|\{[^{}]*\})*\}|[^\s>"'{]+))?/g,
      )) {
        const attribute = kebab(
          written
            .replace(/^(v-bind:|v-on:|bind:|[:@.])/, '')
            .replace(/^[[(]+(attr\.)?|[\])]+$/g, '')
            .replace(/^on(?=[A-Z:])/, '')
            .replace(/^\{(\w+)\}$/, '$1'),
        ).replace(/^-/, '');
        if (
          syntax.test(written) ||
          takes.has(attribute) ||
          /^(aria-.+|data-.+|class|id|key|ref|role|slot|style)$/.test(attribute)
        )
          continue;
        found.push(`${place}: <${name}> has no "${written}"`);
      }
    }
  }
  return found;
}

test('every attribute on a component in the docs exists', () => {
  expect(
    unknown(
      '```vue\n<TypingDots :dots="3" mark="square" />\n```\n```html\n<dotquilt-table-loader row="3" aria-label="a"></dotquilt-table-loader>\n```\n',
      'proof',
    ),
  ).toEqual([
    'proof: <TypingDots> has no ":dots"',
    'proof: <dotquilt-table-loader> has no "row"',
  ]);
  expect(
    pages.flatMap((page) =>
      unknown(readFileSync(page, 'utf8'), relative(root, page)),
    ),
  ).toEqual([]);
  // A tag this file can't read would pass unseen.
  expect(read).toBe(opened);
  expect(read).toBeGreaterThan(80);
});

// As `vue` or `html`, such a template loses its colours after the first tag:
// those languages expect a whole Vue file, or know no `@if`. In a component's
// file, `ts` draws the whole template in the colour of a string.
test('a bare Vue or Angular template is coloured as one', () => {
  const plain: string[] = [];
  for (const file of pages.filter((page) => page.endsWith('.mdx'))) {
    for (const [tag] of readFileSync(file, 'utf8').matchAll(
      /<Code\s[^<]*?Angular\b[^<]*?lang="ts"/g,
    ))
      plain.push(`${relative(root, file)}: ${tag}`);
    for (const [, language, code = ''] of readFileSync(file, 'utf8').matchAll(
      /^[ \t]*```(vue|html|ts)\b(?!-)[^\n]*\n([\s\S]*?)^[ \t]*```/gm,
    ))
      if (
        language === 'vue'
          ? !/^\s*<(script|template)[\s>]/.test(code)
          : language === 'ts'
            ? /template: *`/.test(code)
            : /@(if|for|defer) ?[({]|\s\[[\w.]+\]="|\s\(\w+\)="/.test(code)
      )
        plain.push(`${relative(root, file)}: ${code.trim().split('\n')[0]}`);
  }
  expect(plain).toEqual([]);
});
