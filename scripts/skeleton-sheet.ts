/** One real external resource for mixed skeletons; every shape's rules stay host-scoped. */
export function skeletonSheet(
  shapes: readonly (readonly [string, readonly string[]])[],
  fallbacks: readonly (readonly string[])[],
): string {
  // What every shape has is in there once, for any host.
  const shared = (shapes[0]?.[1] ?? []).filter((css) =>
    shapes.every(([, styles]) => styles.includes(css)),
  );
  return [
    ...shared,
    ...shapes.flatMap(([tag, styles]) =>
      styles
        .filter((css) => !shared.includes(css))
        // `:host` becomes `:host(tag)`; `:host([mark=dash])` becomes
        // `:host(tag[mark=dash])`, one compound selector.
        .map((css) =>
          css.replace(/:host(\()?/g, (_, open) =>
            open ? `:host(${tag}` : `:host(${tag})`,
          ),
        ),
    ),
    ...fallbacks.flat(),
  ].join('\n');
}
