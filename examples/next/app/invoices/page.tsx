import { TableLoader } from '@dotquilt/react';
import { Suspense } from 'react';
import { type Invoice, Invoices, type Sort } from './invoices';

const customers = ['Acme Labs', 'Globex', 'Initech', 'Northwind', 'Umbrella'];
const all: Invoice[] = Array.from({ length: 12 }, (_, i) => ({
  id: 1001 + i,
  customer: customers[(i * 3) % 5] as string,
  amount: 860 + ((i * 1370) % 5200),
}));

// Yours asks the database.
async function find(page: number, sort: Sort) {
  await new Promise((resolve) => setTimeout(resolve, 600));
  return [...all]
    .sort((a, b) => a[sort] - b[sort])
    .slice((page - 1) * 4, page * 4);
}

type Search = Promise<{ page?: string; sort?: string }>;

async function Results({ search }: { search: Search }) {
  const asked = await search;
  const page = Math.min(3, Math.max(1, Number(asked.page) || 1));
  const sort = asked.sort === 'amount' ? 'amount' : 'id';
  return <Invoices page={page} sort={sort} rows={await find(page, sort)} />;
}

export default function InvoicesPage({
  searchParams,
}: {
  searchParams: Search;
}) {
  return (
    <>
      <h1>Invoices</h1>
      {/* Only the first visit shows this. */}
      <Suspense
        fallback={
          <TableLoader
            rows={5}
            rowHeight={41}
            columns={[
              { kind: 'number' },
              { kind: 'text', width: 2 },
              { kind: 'number' },
            ]}
          />
        }
      >
        <Results search={searchParams} />
      </Suspense>
    </>
  );
}
