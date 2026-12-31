export interface Order {
  customer: string;
  total: string;
}

/** Stands in for a slow database. */
export async function latestOrders(shop: string): Promise<Order[]> {
  await new Promise((done) => setTimeout(done, 900));
  if (shop === 'closed') throw new Error('No answer from the database.');
  return [
    { customer: 'Globex', total: '$1,250.00' },
    { customer: 'Initech', total: '$830.50' },
    { customer: 'Umbrella', total: '$2,410.00' },
  ];
}
