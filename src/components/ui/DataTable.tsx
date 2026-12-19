import React, { useMemo, useState } from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { clsx } from 'clsx';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { SkeletonTableRows } from './Skeleton';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  sortable?: boolean;
  align?: 'left' | 'center' | 'right';
  className?: string;
  headerClassName?: string;
  sortValue?: (row: T) => string | number | Date | null | undefined;
  render: (row: T) => React.ReactNode;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  rowKey: (row: T, index: number) => string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  onRowClick?: (row: T) => void;
  density?: 'compact' | 'comfortable';
  maxHeight?: string;
  className?: string;
  footer?: React.ReactNode;
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  loading = false,
  error = null,
  onRetry,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your filters or adding a new record.',
  emptyActionLabel,
  onEmptyAction,
  onRowClick,
  density = 'comfortable',
  maxHeight,
  className,
  footer,
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const handleSort = (col: DataTableColumn<T>) => {
    if (!col.sortable) return;
    if (sortKey === col.key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(col.key);
      setSortDir('asc');
    }
  };

  const sortedData = useMemo(() => {
    if (!sortKey) return data;
    const col = columns.find((c) => c.key === sortKey);
    if (!col) return data;
    return [...data].sort((a, b) => {
      const av = col.sortValue ? col.sortValue(a) : (a as any)[col.key];
      const bv = col.sortValue ? col.sortValue(b) : (b as any)[col.key];
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      const aNorm = av instanceof Date ? av.getTime() : typeof av === 'string' ? av.toLowerCase() : av;
      const bNorm = bv instanceof Date ? bv.getTime() : typeof bv === 'string' ? bv.toLowerCase() : bv;
      if (aNorm < bNorm) return sortDir === 'asc' ? -1 : 1;
      if (aNorm > bNorm) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [data, columns, sortKey, sortDir]);

  if (error) {
    return (
      <div className={clsx('rounded-card border border-line bg-surface p-4', className)}>
        <ErrorState message={error} onRetry={onRetry} />
      </div>
    );
  }

  return (
    <div className={clsx('w-full overflow-hidden rounded-card border border-line bg-surface', className)}>
      <div className="w-full overflow-x-auto" style={maxHeight ? { maxHeight, overflowY: 'auto' } : undefined}>
        <table className="w-full text-left border-collapse">
          <thead className="bg-surface-subtle sticky top-0 z-10 border-b border-line">
            <tr>
              {columns.map((col) => {
                const isSorted = sortKey === col.key;
                const alignCls =
                  col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left';
                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={clsx(
                      'font-medium text-ink-muted whitespace-nowrap select-none',
                      density === 'compact' ? 'px-4 py-2.5 text-label' : 'px-5 py-3 text-label-md',
                      alignCls,
                      col.headerClassName
                    )}
                  >
                    {col.sortable ? (
                      <button
                        type="button"
                        onClick={() => handleSort(col)}
                        className={clsx(
                          'inline-flex items-center gap-1.5 hover:text-ink transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-sidebar rounded',
                          col.align === 'right' && 'flex-row-reverse'
                        )}
                      >
                        <span>{col.header}</span>
                        {isSorted ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-ink" strokeWidth={1.7} aria-hidden="true" />
                          ) : (
                            <ArrowDown className="w-3.5 h-3.5 text-ink" strokeWidth={1.7} aria-hidden="true" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 text-ink-subtle" strokeWidth={1.7} aria-hidden="true" />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-line">
            {loading ? (
              <SkeletonTableRows cols={columns.length} rows={4} />
            ) : sortedData.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-5 py-8">
                  <EmptyState
                    title={emptyTitle}
                    description={emptyDescription}
                    actionLabel={emptyActionLabel}
                    onAction={onEmptyAction}
                  />
                </td>
              </tr>
            ) : (
              sortedData.map((row, idx) => (
                <tr
                  key={rowKey(row, idx)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={clsx(
                    'hover:bg-surface-subtle transition-colors duration-150',
                    onRowClick && 'cursor-pointer'
                  )}
                >
                  {columns.map((col) => {
                    const alignCls =
                      col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left';
                    return (
                      <td
                        key={col.key}
                        className={clsx(
                          'align-middle text-ink',
                          density === 'compact' ? 'px-4 py-2.5 text-label-md' : 'px-5 py-3.5 text-body',
                          alignCls,
                          col.className
                        )}
                      >
                        {col.render(row)}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {footer && <div className="border-t border-line bg-surface">{footer}</div>}
    </div>
  );
}
