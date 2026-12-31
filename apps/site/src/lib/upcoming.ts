import { version } from '../../../../packages/core/package.json';

/** `0.5.0` and `0.5` as numbers that compare in order. */
const order = (text: string) =>
  text
    .split('.')
    .reduce((sum, part, i) => sum + Number(part) * 1000 ** (2 - i), 0);

/**
 * The docs mark what a version adds ("from 0.5.0"), and are live before that
 * version is on npm. A page that mentions one says so under its title, in
 * its Markdown copy too: an option npm doesn't have yet fails silently.
 */
export function upcoming(body = '', released: string = version) {
  const next = [...body.matchAll(/\bfrom (?:version )?(\d+\.\d+(?:\.\d+)?)/gi)]
    .map(([, found = '']) => found)
    // The next major version only comes up in promises, not in features.
    .filter(
      (found) =>
        found.split('.')[0] === released.split('.')[0] &&
        order(found) > order(released),
    )
    .sort((a, b) => order(a) - order(b))[0];
  if (!next) return undefined;
  const full = next.split('.').length < 3 ? `${next}.0` : next;
  return `npm has version ${released}. What this page marks “from ${full}” isn’t out yet, and does nothing until then.`;
}
