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
  /** What the column holds, for the placeholder's marks. */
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
  /** Names the current request, so a stale answer can't settle a newer one. */
  cycle?: string;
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
                <TableHead key={column.key}>{column.header}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={String(row[rowKey])}>
                {columns.map((column) => (
                  <TableCell key={column.key}>{row[column.key]}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : null}
    </LoadingRegion>
  );
}
