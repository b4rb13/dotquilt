import type { PageServerLoad } from './$types';

async function messagesOf(id: string) {
  await new Promise((resolve) => setTimeout(resolve, 600));
  if (id === 'missing') throw new Error('No such thread');
  return [
    { id: 1, text: `Thread ${id}: the budget table is at the end now.` },
    { id: 2, text: 'Thanks, that reads much better.' },
    { id: 3, text: 'Sending it to the board on Friday.' },
  ];
}

// Not awaited, so the page is sent at once and the messages follow it.
export const load: PageServerLoad = ({ params }) => {
  const messages = messagesOf(params.id);
  // Without this, an early failure would stop the server.
  messages.catch(() => {});
  return { id: params.id, messages };
};
