import type { PageServerLoad } from './$types';

const customers = ['Acme Labs', 'Globex', 'Initech', 'Northwind', 'Umbrella'];
const all = Array.from({ length: 12 }, (_, i) => ({
  id: 1001 + i,
  customer: customers[(i * 3) % 5] as string,
  amount: 860 + ((i * 1370) % 5200),
}));

// Yours asks the database.
async function invoices(page: number, sort: 'id' | 'amount') {
  await new Promise((resolve) => setTimeout(resolve, 600));
  return [...all]
    .sort((a, b) => a[sort] - b[sort])
    .slice((page - 1) * 4, page * 4);
}

export const load: PageServerLoad = ({ url }) => {
  const page = Math.min(
    3,
    Math.max(1, Number(url.searchParams.get('page')) || 1),
  );
  const sort = url.searchParams.get('sort') === 'amount' ? 'amount' : 'id';
  // Not awaited, so the page doesn't wait for the rows.
  const rows = invoices(page, sort);
  // Without this, an early failure would stop the server.
  rows.catch(() => {});
  return { page, sort, rows };
};
