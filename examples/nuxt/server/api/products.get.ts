const products = [
  { id: 1, name: 'Stoneware bowl', kind: 'bowls' },
  { id: 2, name: 'Soup bowl', kind: 'bowls' },
  { id: 3, name: 'Desk lamp', kind: 'lamps' },
];

export default defineEventHandler(async (event) => {
  const { kind } = getQuery(event);
  await new Promise((resolve) => setTimeout(resolve, 500));
  return products.filter((product) => product.kind === kind);
});
