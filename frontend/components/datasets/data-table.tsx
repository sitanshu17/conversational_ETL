'use client';

import {
  columnFilteringFeature,
  columnResizingFeature,
  columnSizingFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  tableFeatures,
  useTable,
  type Row,
} from '@tanstack/react-table';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ListFilter,
  Search,
  X,
} from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { CellValue, DatasetColumn, DatasetRow } from '@/types/dataset';
import { ColumnTypeIcon } from './dataset-meta';

const compareNullsLast = (a: CellValue, b: CellValue, fallback: () => number) => {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return fallback();
};

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  columnSizingFeature,
  columnResizingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns: { includesString: filterFn_includesString },
  sortFns: { alphanumeric: sortFn_alphanumeric, basic: sortFn_basic },
});

type Features = typeof features;
const helper = createColumnHelper<Features, DatasetRow>();

const PAGE_SIZES = [25, 50, 100, 250, 500];
const EMPTY_ROWS: DatasetRow[] = [];

function estimateWidth(column: DatasetColumn) {
  const sample = Math.max(column.name.length + 4, ...column.sampleValues.map((value) => value.length));
  if (column.type === 'boolean') return Math.max(96, column.name.length * 8 + 64);
  return Math.min(320, Math.max(96, sample * 7.6 + 32));
}

function Cell({ value, type }: { value: CellValue; type: DatasetColumn['type'] }) {
  if (value === null || value === '') return <span className="text-[11px] text-subtle-foreground italic">null</span>;
  if (typeof value === 'boolean') {
    return (
      <span
        className={cn(
          'inline-flex rounded px-1.5 py-px font-mono text-[11px]',
          value ? 'bg-success-soft text-success' : 'bg-muted text-muted-foreground',
        )}
      >
        {String(value)}
      </span>
    );
  }
  if (typeof value === 'number') {
    return <span className="tabular-nums">{Number.isInteger(value) ? formatNumber(value) : value.toLocaleString('en-US', { maximumFractionDigits: 4 })}</span>;
  }
  return (
    <span className={cn(type === 'email' && 'text-brand/90')} title={value.length > 40 ? value : undefined}>
      {value}
    </span>
  );
}

export interface DataTableProps {
  columns: DatasetColumn[];
  rows: DatasetRow[] | undefined;
  /** `compact` for inline chat previews; `full` adds search, per-column filters, and pagination. */
  variant?: 'compact' | 'full';
  initialPageSize?: number;
  maxHeight?: number | string;
  totalRows?: number;
  toolbar?: ReactNode;
  className?: string;
}

export function DataTable({
  columns,
  rows,
  variant = 'full',
  initialPageSize = 50,
  maxHeight = variant === 'compact' ? 360 : undefined,
  totalRows,
  toolbar,
  className,
}: DataTableProps) {
  const full = variant === 'full';
  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);

  const typeByColumn = useMemo(() => new Map(columns.map((column) => [column.name, column.type])), [columns]);

  const columnDefs = useMemo(
    () =>
      helper.columns([
        helper.display({
          id: '__row',
          header: '#',
          size: 56,
          enableResizing: false,
          cell: ({ row }) => <span className="text-subtle-foreground tabular-nums">{row.index + 1}</span>,
        }),
        ...columns.map((column) => {
          const numeric = column.type === 'integer' || column.type === 'decimal';
          return helper.accessor((row: DatasetRow) => row[column.name] ?? null, {
            id: column.name,
            header: column.name,
            size: estimateWidth(column),
            minSize: 72,
            maxSize: 720,
            filterFn: 'includesString',
            sortFn: (rowA: Row<Features, DatasetRow>, rowB: Row<Features, DatasetRow>, columnId: string) => {
              const a = rowA.getValue<CellValue>(columnId);
              const b = rowB.getValue<CellValue>(columnId);
              return compareNullsLast(a, b, () =>
                numeric ? Number(a) - Number(b) : String(a).localeCompare(String(b), undefined, { numeric: true }),
              );
            },
            cell: (context) => <Cell value={context.getValue() as CellValue} type={column.type} />,
          });
        }),
      ]),
    [columns],
  );

  const table = useTable({
    features,
    columns: columnDefs,
    data: rows ?? EMPTY_ROWS,
    columnResizeMode: 'onChange',
    globalFilterFn: 'includesString',
    initialState: { pagination: { pageIndex: 0, pageSize: full ? initialPageSize : 20 } },
  });

  useEffect(() => {
    table.setGlobalFilter(deferredSearch);
  }, [deferredSearch, table]);

  const { pagination } = table.state;
  const filteredCount = table.getFilteredRowModel().rows.length;
  const sourceCount = rows?.length ?? 0;
  const pageRows = table.getRowModel().rows;
  const firstRow = filteredCount === 0 ? 0 : pagination.pageIndex * pagination.pageSize + 1;
  const lastRow = Math.min(filteredCount, (pagination.pageIndex + 1) * pagination.pageSize);
  const activeFilters = table.getAllLeafColumns().filter((column) => column.getFilterValue()).length;

  return (
    <div className={cn('flex min-h-0 flex-col', full && 'gap-3', className)}>
      {full ? (
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-48 flex-1 sm:max-w-80">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle-foreground" />
            <span className="sr-only">Search rows</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search all columns…"
              className="h-8 w-full rounded-lg border border-input bg-transparent pr-8 pl-9 text-sm outline-none placeholder:text-subtle-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
            />
            {search ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearch('')}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            ) : null}
          </label>
          <Button
            variant={showFilters ? 'secondary' : 'outline'}
            size="sm"
            onClick={() => setShowFilters((value) => !value)}
            aria-pressed={showFilters}
          >
            <ListFilter />
            Filters
            {activeFilters > 0 ? (
              <span className="rounded bg-brand px-1 text-[10px] font-semibold text-brand-foreground tabular-nums">{activeFilters}</span>
            ) : null}
          </Button>
          {activeFilters > 0 || search ? (
            <Button
              variant="subtle"
              size="sm"
              onClick={() => {
                table.resetColumnFilters();
                setSearch('');
              }}
            >
              Reset
            </Button>
          ) : null}
          <div className="ml-auto flex items-center gap-2">{toolbar}</div>
        </div>
      ) : null}

      <div
        className={cn(
          'scrollbar-thin relative min-h-0 overflow-auto rounded-xl border border-border bg-card',
          full && 'flex-1',
        )}
        style={{ maxHeight }}
      >
        <table className="border-separate border-spacing-0 text-[13px]" style={{ width: table.getTotalSize(), tableLayout: 'fixed' }}>
          <thead className="sticky top-0 z-10">
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const column = header.column;
                  const sorted = column.getIsSorted();
                  const type = typeByColumn.get(column.id);
                  const isRowNumber = column.id === '__row';
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                      className={cn(
                        'group/th relative h-9 border-b border-border bg-muted/80 px-3 text-left align-middle font-medium text-muted-foreground backdrop-blur-sm',
                        isRowNumber && 'sticky left-0 z-10 bg-muted px-2 text-center shadow-[inset_-1px_0_0_var(--border)]',
                      )}
                      style={{ width: header.getSize() }}
                    >
                      {isRowNumber ? (
                        '#'
                      ) : (
                        <button
                          type="button"
                          onClick={column.getToggleSortingHandler()}
                          className="flex w-full min-w-0 items-center gap-1.5 text-left outline-none hover:text-foreground focus-visible:text-foreground"
                          title={`Sort by ${column.id}`}
                        >
                          {type ? <ColumnTypeIcon type={type} /> : null}
                          <span className="truncate font-mono text-[12px] text-foreground/90">
                            <table.FlexRender header={header} />
                          </span>
                          {sorted === 'asc' ? (
                            <ArrowUp className="ml-auto size-3.5 shrink-0 text-foreground" />
                          ) : sorted === 'desc' ? (
                            <ArrowDown className="ml-auto size-3.5 shrink-0 text-foreground" />
                          ) : (
                            <ArrowUpDown className="ml-auto size-3.5 shrink-0 opacity-0 transition-opacity group-hover/th:opacity-60" />
                          )}
                        </button>
                      )}
                      {column.getCanResize() ? (
                        <div
                          role="separator"
                          aria-orientation="vertical"
                          aria-label={`Resize ${column.id}`}
                          onMouseDown={header.getResizeHandler()}
                          onTouchStart={header.getResizeHandler()}
                          onDoubleClick={() => column.resetSize()}
                          className={cn(
                            'absolute top-0 right-0 h-full w-1.5 cursor-col-resize touch-none select-none after:absolute after:inset-y-2 after:right-0 after:w-px after:bg-border hover:after:w-0.5 hover:after:bg-brand',
                            column.getIsResizing() && 'after:w-0.5 after:bg-brand',
                          )}
                        />
                      ) : null}
                    </th>
                  );
                })}
              </tr>
            ))}
            {full && showFilters ? (
              <tr>
                {table.getLeafHeaders().map((header) => (
                  <th key={header.id} className={cn('border-b border-border bg-background px-1.5 py-1.5', header.column.id === '__row' && 'sticky left-0 z-10')}>
                    {header.column.id === '__row' ? null : (
                      <input
                        value={(header.column.getFilterValue() as string | undefined) ?? ''}
                        onChange={(event) => header.column.setFilterValue(event.target.value || undefined)}
                        placeholder="Filter…"
                        aria-label={`Filter ${header.column.id}`}
                        className="h-7 w-full rounded-md border border-input bg-transparent px-2 text-xs font-normal outline-none placeholder:text-subtle-foreground focus-visible:border-ring"
                      />
                    )}
                  </th>
                ))}
              </tr>
            ) : null}
          </thead>
          <tbody>
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={table.getAllLeafColumns().length} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  {rows === undefined ? 'Loading rows…' : 'No rows match the current filters.'}
                </td>
              </tr>
            ) : (
              pageRows.map((row) => (
                <tr key={row.id} className="group/tr">
                  {row.getAllCells().map((cell) => (
                    <td
                      key={cell.id}
                      className={cn(
                        'h-9 truncate border-b border-border/70 px-3 align-middle group-last/tr:border-b-0 group-hover/tr:bg-accent/50',
                        cell.column.id === '__row' && 'sticky left-0 bg-card px-2 text-center text-xs shadow-[inset_-1px_0_0_var(--border)]',
                        (typeByColumn.get(cell.column.id) === 'integer' || typeByColumn.get(cell.column.id) === 'decimal') && 'text-right',
                      )}
                      style={{ width: cell.column.getSize(), maxWidth: cell.column.getSize() }}
                    >
                      <table.FlexRender cell={cell} />
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {full || table.getPageCount() > 1 ? (
        <div className={cn('flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground', !full && 'mt-2')}>
          <span className="tabular-nums">
            {filteredCount === 0
              ? 'No rows'
              : `Showing ${formatNumber(firstRow)}–${formatNumber(lastRow)} of ${formatNumber(filteredCount)}`}
            {filteredCount !== sourceCount ? ` (filtered from ${formatNumber(sourceCount)})` : ''}
            {totalRows && totalRows > sourceCount ? ` · first ${formatNumber(sourceCount)} of ${formatNumber(totalRows)} loaded` : ''}
          </span>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2">
              Rows per page
              <select
                value={pagination.pageSize}
                onChange={(event) => table.setPageSize(Number(event.target.value))}
                className="h-7 rounded-md border border-input bg-background px-1.5 text-xs text-foreground outline-none focus-visible:border-ring"
              >
                {PAGE_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
            <span className="tabular-nums">
              Page {formatNumber(pagination.pageIndex + 1)} of {formatNumber(Math.max(1, table.getPageCount()))}
            </span>
            <div className="flex items-center gap-0.5">
              <Button variant="outline" size="icon-xs" aria-label="First page" onClick={() => table.firstPage()} disabled={!table.getCanPreviousPage()}>
                <ChevronsLeft />
              </Button>
              <Button variant="outline" size="icon-xs" aria-label="Previous page" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
                <ChevronLeft />
              </Button>
              <Button variant="outline" size="icon-xs" aria-label="Next page" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
                <ChevronRight />
              </Button>
              <Button variant="outline" size="icon-xs" aria-label="Last page" onClick={() => table.lastPage()} disabled={!table.getCanLastPage()}>
                <ChevronsRight />
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
