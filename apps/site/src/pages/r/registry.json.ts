import type { APIRoute } from 'astro';
import { registryIndex } from '../../lib/registry';

/** /r/registry.json: the shadcn registry's index (src/lib/registry.ts). */
export const GET: APIRoute = () =>
  new Response(`${JSON.stringify(registryIndex(), null, 2)}\n`, {
    headers: { 'content-type': 'application/json' },
  });
