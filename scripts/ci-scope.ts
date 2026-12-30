// Decides which checks a change needs: the packages', the website's, or both.
// The Quality workflow runs it (.github/workflows/quality.yml).
//
//   git diff --name-only <base> HEAD | bun scripts/ci-scope.ts

export interface Scope {
  packages: boolean;
  site: boolean;
}

const none: Scope = { packages: false, site: false };
const packages: Scope = { packages: true, site: false };
const site: Scope = { packages: false, site: true };
const both: Scope = { packages: true, site: true };

/** The first rule that matches a file decides; no match runs everything. */
const rules: readonly (readonly [RegExp, Scope])[] = [
  // Only a release edits these. The site builds on the packages, so a release
  // is where the two are tested together.
  [/^packages\/[^/]+\/CHANGELOG\.md$/, both],
  // Pages the site serves, and the colours its theme imports.
  [/^apps\/site\/src\//, site],
  [/^design\/tokens\.css$/, site],
  // Prose.
  [/\.md$|^(docs|design|\.agents|\.claude)\/|^LICENSE$/, none],
  // The blocks the site serves at dotquilt.dev/r/ and the dashboard example uses.
  [/^examples\/dashboard\/registry\//, both],
  [/^(apps|examples|tests)\/site\//, site],
  [/^scripts\/(site-[^/]*|indexnow\.ts)$/, site],
  [/^(playwright|tsconfig)\.site\.(config\.ts|json)$/, site],
  [/^\.github\/workflows\/indexnow\.yml$/, site],
  // The changelog reader (the site's page) and what CI itself runs on.
  [/^scripts\/(changelog|ci-scope)\.ts$/, both],
  [/^(packages|examples|tests|scripts|\.changeset)\//, packages],
  [/^(playwright\.config\.ts|tsconfig\.json)$/, packages],
  [/^\.github\/workflows\/(release|legacy)\.yml$/, packages],
];

/** What the changed `files` need. */
export function scopeOf(files: readonly string[]): Scope {
  const scope = { ...none };
  const add = (one: Scope) => {
    scope.packages ||= one.packages;
    scope.site ||= one.site;
  };
  for (const file of files)
    if (file !== 'bun.lock')
      add(rules.find(([pattern]) => pattern.test(file))?.[1] ?? both);
  // The lockfile follows the package.json that changed with it. Alone, it
  // can move any dependency.
  if (
    files.includes('bun.lock') &&
    !files.some((file) => /(^|\/)package\.json$/.test(file))
  )
    add(both);
  return scope;
}

if (import.meta.main) {
  // `--all` is a manual run, or a push whose base is unknown.
  const files = process.argv.includes('--all')
    ? undefined
    : (await Bun.stdin.text()).split('\n').filter(Boolean);
  const scope = files ? scopeOf(files) : both;
  console.error(`Changed:\n${files?.join('\n') ?? 'everything'}`);
  // The step's outputs.
  console.log(`packages=${scope.packages}\nsite=${scope.site}`);
}
