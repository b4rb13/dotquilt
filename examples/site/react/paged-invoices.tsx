'use client';
import { LoadingRegion, TableLoader } from '@dotquilt/react';
import { useEffect, useState } from 'react';
import { type Invoice, invoiceColumns } from '../data';

export function PagedInvoices() {
  const [page, setPage] = useState(1);
  const [shown, setShown] = useState<{ page: number; rows: Invoice[] }>();

  useEffect(() => {
    const request = new AbortController();
    fetch(`/api/invoices?page=${page}`, { signal: request.signal })
      .then((response) => response.json())
      .then((rows) => setShown({ page, rows }))
      .catch(() => {}); // Show your own error here.
    return () => request.abort();
  }, [page]);

  // Marks for the first page only. After that the old rows, and the header,
  // stay on screen until the next page is there.
  const state = !shown
    ? 'pending'
    : shown.page === page
      ? 'ready'
      : 'refreshing';

  return (
    <>
      <LoadingRegion
        aria-label="Invoices"
        state={state}
        placeholder={
          <TableLoader rows={5} rowHeight={41} columns={invoiceColumns} />
        }
      >
        <table className="invoices">
          <thead>
            <tr>
              <th>Customer</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Due</th>
            </tr>
          </thead>
          <tbody>
            {shown?.rows.map((invoice) => (
              <tr key={invoice.customer}>
                <td>{invoice.customer}</td>
                <td>{invoice.amount}</td>
                <td>{invoice.status}</td>
                <td>{invoice.due}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </LoadingRegion>
      {/* aria-disabled, unlike disabled, keeps the focus on the first page. */}
      <button
        type="button"
        aria-disabled={page === 1}
        onClick={() => setPage(Math.max(1, page - 1))}
      >
        Previous
      </button>
      <button type="button" onClick={() => setPage(page + 1)}>
        Next
      </button>
    </>
  );
}
