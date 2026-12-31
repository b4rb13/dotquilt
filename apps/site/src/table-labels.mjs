// @ts-check
/**
 * Gives each table cell its column's heading as `data-label`. On a phone a
 * table shows one block per row (theme.css), so every value needs its name
 * beside it.
 *
 * @returns {import('astro').AstroIntegration}
 */
export function tableLabels() {
  return {
    name: 'dotquilt-table-labels',
    hooks: {
      'astro:config:setup': ({ config }) => {
        const { processor } = config.markdown;
        /** @type {any} */ (processor).options.hastPlugins.push({
          name: 'dotquilt-table-labels',
          element: [{ filter: ['table'], visit: label }],
        });
      },
    },
  };
}

/** @param {any} node @param {string} tag @returns {any[]} */
const inside = (node, tag) =>
  (node.children ?? []).flatMap((/** @type {any} */ child) =>
    child.tagName === tag ? [child] : inside(child, tag),
  );

/** @param {any} table @param {any} ctx */
function label(table, ctx) {
  const names = inside(table, 'th').map((cell) => ctx.textContent(cell).trim());
  for (const row of inside(table, 'tr'))
    for (const [index, cell] of inside(row, 'td').entries())
      if (index && names[index])
        ctx.setProperty(cell, 'data-label', names[index]);
}
