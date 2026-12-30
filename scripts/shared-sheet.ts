/**
 * An external stylesheet holds a loader's rules twice: for the element and for
 * its server markup. Its last rules, behind `@supports`, draw both the same
 * way, so this writes each of them once, for both selectors. They move to the
 * end of the file; the sources already keep them after what they override.
 */
export function sharedSheet(styles: readonly string[]): string {
  const css = styles.join('\n');
  const groups = new Map<string, Map<string, string[]>>();
  // `@supports (…){@media(…){selector{…}…}}`: rules hold no braces of their own.
  const rest = css.replace(
    /(@supports[^{]*\{@media[^{]*\{)((?:[^{}]+\{[^{}]*\})+)\}\}/g,
    (_, condition: string, rules: string) => {
      const group = groups.get(condition) ?? new Map<string, string[]>();
      groups.set(condition, group);
      for (const [, selector = '', body = ''] of rules.matchAll(
        /([^{}]+)\{([^{}]*)\}/g,
      ))
        group.set(body, [...(group.get(body) ?? []), selector]);
      return '';
    },
  );
  return [
    rest,
    ...[...groups].map(
      ([condition, group]) =>
        `${condition}${[...group].map(([body, selectors]) => `${selectors.join()}{${body}}`).join('')}}}`,
    ),
  ].join('\n');
}
