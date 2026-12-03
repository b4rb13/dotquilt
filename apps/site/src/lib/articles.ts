import type { CollectionEntry } from 'astro:content';

/**
 * The articles in src/content/docs/articles/: pages with a `published` date,
 * listed on /articles/, in llms.txt, and described to search engines as
 * blog posts (src/routeData.ts).
 */

type Entry = CollectionEntry<'docs'>;

export const isArticle = (id: string) => id.startsWith('articles/');

/** The articles, newest first. */
export function articles(entries: readonly Entry[]): Entry[] {
  return entries
    .filter((entry) => isArticle(entry.id) && entry.data.published)
    .sort(
      (a, b) =>
        (b.data.published?.getTime() ?? 0) - (a.data.published?.getTime() ?? 0),
    );
}

/** Who writes them: the maintainer, by their GitHub account. */
export const author = { name: 'b4rb13', url: 'https://github.com/b4rb13' };

/** `2026-12-04`, for `<time datetime>` and JSON-LD. */
export const isoDate = (date: Date) => date.toISOString().slice(0, 10);

/** `4 December 2026`, as the site writes dates. */
export const longDate = (date: Date) =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);

/** Minutes to read the prose, at 230 words a minute; code isn't counted. */
export function readingMinutes(body = ''): number {
  const prose = body
    .replace(/^(```|~~~)[\s\S]*?^\1/gm, '')
    .replace(/^(import|export)\s.*$/gm, '')
    .replace(/<[^>]+>/g, '');
  const words = prose.match(/[\p{L}\p{N}'’-]+/gu)?.length ?? 0;
  return Math.max(1, Math.round(words / 230));
}
