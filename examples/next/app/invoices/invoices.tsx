'use client';
import { LoadingRegion } from '@dotquilt/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ReactNode, useTransition } from 'react';

export type Sort = 'id' | 'amount';
export interface Invoice {
  id: number;
  customer: string;
  amount: number;
}

export function Invoices({
  page,
  sort,
  rows,
}: {
  page: number;
  sort: Sort;
  rows: Invoice[];
}) {
  const router = useRouter();
  // In a transition, React keeps these rows until the next ones are there.
  const [isPending, startTransition] = useTransition();

  const link = (
    to: { page: number; sort: Sort },
    label: ReactNode,
    current = false,
  ) => {
    const href = `?sort=${to.sort}&page=${to.page}`;
    return (
      <Link
        href={href}
        aria-current={current ? 'page' : undefined}
        onNavigate={(event) => {
          event.preventDefault();
          startTransition(() => router.push(href, { scroll: false }));
        }}
      >
        {label}
      </Link>
    );
  };

  return (
    <>
      <LoadingRegion
        aria-label="Invoices"
        state={isPending ? 'refreshing' : 'ready'}
      >
        <table className="invoices">
          <thead>
            <tr>
              <th aria-sort={sort === 'id' ? 'ascending' : undefined}>
                {link({ page: 1, sort: 'id' }, 'Number')}
              </th>
              <th>Customer</th>
              <th aria-sort={sort === 'amount' ? 'ascending' : undefined}>
                {link({ page: 1, sort: 'amount' }, 'Amount')}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((invoice) => (
              <tr key={invoice.id}>
                <td>{invoice.id}</td>
                <td>{invoice.customer}</td>
                <td>${invoice.amount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </LoadingRegion>
      <nav aria-label="Invoice pages">
        {[1, 2, 3].map((to) => (
          <span key={to}>
            {link({ page: to, sort }, `Page ${to}`, to === page)}{' '}
          </span>
        ))}
      </nav>
    </>
  );
}
