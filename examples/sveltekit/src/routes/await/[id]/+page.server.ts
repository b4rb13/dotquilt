import type { PageServerLoad } from './$types';

async function notesOf(id: string) {
  await new Promise((resolve) => setTimeout(resolve, 900));
  if (id === 'missing') throw new Error('No such report');
  return [`Report ${id}: revenue grew 12% this month.`, 'Support got faster.'];
}

// Not awaited, so the page is sent at once and the notes follow it.
export const load: PageServerLoad = ({ params }) => {
  const notes = notesOf(params.id);
  // Without this, an early failure would stop the server.
  notes.catch(() => {});
  return { id: params.id, notes };
};
