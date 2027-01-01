import { LoadingRegion, TableLoader } from '@dotquilt/react';
import type { TableColumn } from 'dotquilt/table';
import type { ReactNode } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export interface DataTableColumn<Row> {
  key: keyof Row & string;
  header: string;
  /**
   * What the column holds, for the placeholder's marks. A `number` column is
   * aligned to the right, as its marks are, so its digits line up.
   */
  kind?: TableColumn['kind'];
  /** The column's share of the placeholder's width. */
  width?: number;
}

export interface DataTableProps<Row> {
  /** Names the table for assistive technology, such as "Invoices". */
  label: string;
  columns: readonly DataTableColumn<Row>[];
  /** The rows. Leave them out while they load. */
  rows?: readonly Row[];
  /** The key that tells rows apart. */
  rowKey: keyof Row & string;
  /** How many rows the placeholder shows. */
  placeholderRows?: number;
  /** Names the current request: a new name starts a new load. */
  cycle?: string | number;
}

/**
 * A table whose rows are drawn in marks while they load, column by column in
 * the shape of what each holds, then hand over to the real rows.
 * https://dotquilt.dev/docs/components/table-loader/
 */
export function DataTable<Row extends Record<string, ReactNode>>({
  label,
  columns,
  rows,
  rowKey,
  placeholderRows = 4,
  cycle,
}: DataTableProps<Row>) {
  const shape: TableColumn[] = columns.map(({ kind = 'text', width }) =>
    width === undefined ? { kind } : { kind, width },
  );
  const align = ({ kind }: DataTableColumn<Row>) =>
    kind === 'number' ? 'text-right tabular-nums' : undefined;
  return (
    <LoadingRegion
      aria-label={label}
      state={rows ? 'ready' : 'pending'}
      cycle={cycle}
      placeholder={
        // One more row for the header, at the average height of all of them.
        <TableLoader
          rows={placeholderRows + 1}
          rowHeight={(40 + 37 * placeholderRows) / (placeholderRows + 1)}
          columns={shape}
        />
      }
    >
      {rows ? (
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((column) => (
                <TableHead key={column.key} className={align(column)}>
                  {column.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={String(row[rowKey])}>
                {columns.map((column) => (
                  <TableCell key={column.key} className={align(column)}>
                    {row[column.key]}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : null}
    </LoadingRegion>
  );
}
