// IndexNow: after each production deploy, tells the search engines that
// take part (Bing, which also serves DuckDuckGo and Yahoo, plus Yandex,
// Seznam, Naver and Yep) which pages of dotquilt.dev changed, so they crawl
// them again soon instead of on their own schedule.
//
// .github/workflows/indexnow.yml runs this with the commit Vercel deployed:
// `bun run scripts/indexnow.ts` submits the pages that commit changed;
// `bun run scripts/indexnow.ts --all` submits every page in the sitemap.
// The key is public by design: engines check it against the key file the
// site serves (apps/site/public/<key>.txt), which proves we own the host.
import { execFileSync } from 'node:child_process';

export const site = 'https://dotquilt.dev';
export const key = '8c0af5ff0e58db0d18327747e29bb005';
export const keyLocation = `${site}/${key}.txt`;
const endpoint = 'https://api.indexnow.org/indexnow';

const content = 'apps/site/src/content/docs/';

/**
 * The page addresses a commit's changed files touch: a docs page's own
 * address, the changelog page for a package changelog, the API reference for
 * the element descriptions, or `'all'` when a change can alter every page
 * (layout, styles, components, examples the pages show). Files that no page
 * shows, such as tests or the Markdown copies for agents, touch none.
 */
export function changedPages(files: readonly string[]): string[] | 'all' {
  const pages = new Set<string>();
  for (const file of files) {
    if (file.startsWith(content) && /\.mdx?$/.test(file)) {
      const id = file.slice(content.length).replace(/\.mdx?$/, '');
      // The 404 page is not a page to index.
      if (id !== '404')
        pages.add(id === 'index' ? '/' : `/${id.replace(/\/index$/, '')}/`);
    } else if (file === 'apps/site/src/pages/license.astro') {
      pages.add('/license/');
    } else if (file.startsWith('apps/site/src/pages/')) {
      // The files for agents and apps (llms.txt, Markdown copies, social
      // cards, icons, JSON): not pages.
    } else if (/^packages\/[^/]+\/CHANGELOG\.md$/.test(file)) {
      pages.add('/docs/changelog/');
    } else if (file.startsWith('packages/core/meta/')) {
      pages.add('/docs/api/');
    } else if (
      file.startsWith('apps/site/src/markdown/') ||
      /^apps\/site\/[^/]+\.md$/.test(file)
    ) {
      // Markdown copies for agents, and notes about the site: not pages.
    } else if (file.startsWith('apps/site/') || file.startsWith('examples/')) {
      return 'all';
    }
  }
  return [...pages].sort();
}

/** Every page address in a sitemap's XML. */
export function sitemapPages(xml: string): string[] {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    ([, url]) => new URL(url ?? '').pathname,
  );
}

/** The request body IndexNow expects for these page addresses. */
export function submission(paths: readonly string[]) {
  return {
    host: new URL(site).host,
    key,
    keyLocation,
    urlList: paths.map((path) => new URL(path, site).href),
  };
}

async function allPages(): Promise<string[]> {
  const index = await (await fetch(`${site}/sitemap-index.xml`)).text();
  const pages: string[] = [];
  for (const sitemap of sitemapPages(index))
    pages.push(...sitemapPages(await (await fetch(site + sitemap)).text()));
  return pages;
}

if (import.meta.main) {
  const files = process.argv.includes('--all')
    ? null
    : execFileSync('git', ['diff', '--name-only', 'HEAD^1', 'HEAD'], {
        encoding: 'utf8',
      })
        .split('\n')
        .filter(Boolean);
  const changed = files ? changedPages(files) : 'all';
  const paths = changed === 'all' ? await allPages() : changed;
  if (!paths.length) {
    console.log('No page changed: nothing to submit.');
    process.exit(0);
  }
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify(submission(paths)),
  });
  console.log(
    `IndexNow answered ${response.status} for ${paths.length} pages:`,
  );
  for (const path of paths) console.log(`  ${site}${path}`);
  // 200: received. 202: received, the key is still being checked.
  if (response.status !== 200 && response.status !== 202) {
    console.error(await response.text());
    process.exit(1);
  }
}
