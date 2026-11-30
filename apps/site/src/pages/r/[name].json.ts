import type { APIRoute, GetStaticPaths } from 'astro';
import {
  type RegistryItemSource,
  registryItem,
  registryItems,
  sourceDir,
} from '../../lib/registry';

// The block sources, from the dashboard example that tests them.
const sources = import.meta.glob<string>(
  '../../../../../examples/dashboard/registry/dotquilt/*.tsx',
  { query: '?raw', import: 'default', eager: true },
);

function read(path: string): string {
  const file = path.slice(sourceDir.length + 1);
  const source = Object.entries(sources).find(([key]) =>
    key.endsWith(`/${file}`),
  )?.[1];
  if (source === undefined) throw new Error(`No registry source: ${path}`);
  return source;
}

export const getStaticPaths: GetStaticPaths = () =>
  registryItems.map((item) => ({ params: { name: item.name }, props: item }));

/** /r/<name>.json: one shadcn registry item, with its file's contents. */
export const GET: APIRoute = ({ props }) =>
  new Response(
    `${JSON.stringify(registryItem(props as RegistryItemSource, read), null, 2)}\n`,
    { headers: { 'content-type': 'application/json' } },
  );
