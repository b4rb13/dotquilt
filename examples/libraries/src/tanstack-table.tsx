import { LoadingRegion, TableLoader } from '@dotquilt/react';
import {
  createColumnHelper,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import type { Invoice } from './invoices';

const features = tableFeatures({});
const helper = createColumnHelper<typeof features, Invoice>();
const columns = helper.columns([
  helper.accessor('customer', { header: 'Customer' }),
  helper.accessor('amount', { header: 'Amount' }),
  helper.accessor('status', { header: 'Status' }),
  helper.accessor('due', { header: 'Due' }),
]);
// Stable, so a table without data keeps its row model between renders.
const none: Invoice[] = [];

export function InvoiceTable({ data }: { data?: Invoice[] | undefined }) {
  const table = useTable({ features, columns, data: data ?? none });
  return (
    <LoadingRegion
      aria-label="Invoices"
      state={data ? 'ready' : 'pending'}
      placeholder={
        <TableLoader
          rows={5}
          rowHeight={40}
          columns={[
            { kind: 'text' },
            { kind: 'number' },
            { kind: 'badge' },
            { kind: 'date' },
          ]}
        />
      }
    >
      {data && (
        <table>
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => (
                  <th key={header.id}>
                    <table.FlexRender header={header} />
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id}>
                {row.getAllCells().map((cell) => (
                  <td key={cell.id}>
                    <table.FlexRender cell={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </LoadingRegion>
  );
}
