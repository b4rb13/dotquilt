const customers = ['Acme Labs', 'Globex', 'Initech', 'Northwind', 'Umbrella'];
const all = Array.from({ length: 12 }, (_, i) => ({
  id: 1001 + i,
  customer: customers[(i * 3) % 5] as string,
  amount: 860 + ((i * 1370) % 5200),
}));

// Yours asks the database.
export default defineEventHandler(async (event) => {
  const query = getQuery(event);
  const page = Math.min(3, Math.max(1, Number(query.page) || 1));
  const sort = query.sort === 'amount' ? 'amount' : 'id';
  await new Promise((resolve) => setTimeout(resolve, 600));
  return [...all]
    .sort((a, b) => a[sort] - b[sort])
    .slice((page - 1) * 4, page * 4);
});
