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
  /** The column's share of the table's width. */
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
 * A table that shows its headings at once. Its rows are drawn in marks while
 * they load, in the shape of what each column holds, then hand over.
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
  const total = columns.reduce((sum, { width = 1 }) => sum + width, 0);
  const align = ({ kind }: DataTableColumn<Row>) =>
    kind === 'number' ? 'text-right tabular-nums' : undefined;
  // The same headings while the rows load, at the same widths.
  const header = (
    <TableHeader>
      <TableRow>
        {columns.map((column) => (
          <TableHead
            key={column.key}
            className={align(column)}
            style={{ width: `${(100 * (column.width ?? 1)) / total}%` }}
          >
            {column.header}
          </TableHead>
        ))}
      </TableRow>
    </TableHeader>
  );
  return (
    <LoadingRegion
      aria-label={label}
      state={rows ? 'ready' : 'pending'}
      cycle={cycle}
      placeholder={
        <>
          <Table>{header}</Table>
          {/* The cells' 8px, less the 4px marks start in; they end 10px in.
              Rows are 37px, with the line between them in the last pixel; the
              last one has no line below it. */}
          <TableLoader
            className="box-border bg-[linear-gradient(transparent_36px,var(--border)_0)] bg-size-[100%_37px] ps-1"
            rows={placeholderRows}
            rowHeight={37 - 1 / placeholderRows}
            columns={shape}
          />
        </>
      }
    >
      {rows ? (
        <Table>
          {header}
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
