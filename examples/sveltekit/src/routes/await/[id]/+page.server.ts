import type { PageServerLoad } from './$types';

// "flaky-…" fails the first time, to show how trying again goes.
const asked = new Set<string>();

async function notesOf(id: string) {
  await new Promise((resolve) => setTimeout(resolve, 900));
  if (id === 'missing') throw new Error('No such report');
  if (id.startsWith('flaky') && !asked.has(id)) {
    asked.add(id);
    throw new Error('No answer');
  }
  return [`Report ${id}: revenue grew 12% this month.`, 'Support got faster.'];
}

// Not awaited, so the page is sent at once and the notes follow it.
export const load: PageServerLoad = ({ params, depends }) => {
  depends('report:notes');
  const notes = notesOf(params.id);
  // Without this, an early failure would stop the server.
  notes.catch(() => {});
  return { id: params.id, notes };
};
