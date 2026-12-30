import type { APIRoute } from 'astro';
import prompt from '../prompts/upgrade.md?raw';

/**
 * The upgrade prompt as plain Markdown, for coding assistants that fetch it.
 * The docs page docs/upgrading shows the same file.
 */
export const GET: APIRoute = () =>
  new Response(prompt, {
    headers: { 'content-type': 'text/markdown; charset=utf-8' },
  });
