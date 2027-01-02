// @ts-check
/**
 * Gives each table cell its column's heading as `data-label`. On a phone a
 * table shows one block per row (theme.css), so every value needs its name
 * beside it.
 *
 * An options table's attribute and prop share one cell: the names are mostly
 * the same, and the descriptions need the room.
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
  const heads = inside(table, 'th');
  const names = heads.map((cell) => ctx.textContent(cell).trim());
  const joined = names[0] === 'Attribute' && names[1] === 'Prop';
  if (joined) {
    ctx.appendChild(heads[0], { type: 'text', value: ' or prop' });
    ctx.removeNode(heads[1]);
  }
  for (const row of inside(table, 'tr')) {
    const cells = inside(row, 'td');
    for (const [index, cell] of cells.entries())
      if (index > (joined ? 1 : 0) && names[index])
        ctx.setProperty(cell, 'data-label', names[index]);
    if (!joined || !cells[1]) continue;
    const prop = ctx.textContent(cells[1]).trim();
    if (prop && prop !== ctx.textContent(cells[0]).trim())
      ctx.appendChild(cells[0], {
        type: 'element',
        tagName: 'span',
        properties: { className: ['option-prop'] },
        children: [
          { type: 'text', value: 'prop ' },
          {
            type: 'element',
            tagName: 'code',
            properties: { dir: 'auto' },
            children: [{ type: 'text', value: prop }],
          },
        ],
      });
    ctx.removeNode(cells[1]);
  }
}
