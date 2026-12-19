import React, { TableHTMLAttributes, TdHTMLAttributes, ThHTMLAttributes } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface TableProps extends TableHTMLAttributes<HTMLTableElement> {
  density?: 'compact' | 'comfortable';
  containerClassName?: string;
}

export const Table: React.FC<TableProps> = ({
  className,
  containerClassName,
  density = 'comfortable',
  children,
  ...props
}) => (
  <div
    className={twMerge(
      clsx(
        'w-full overflow-x-auto rounded-card border border-line bg-surface',
        containerClassName
      )
    )}
  >
    <table
      className={twMerge(
        clsx(
          'w-full text-left font-sans text-ink border-collapse',
          density === 'compact' ? 'text-label-md' : 'text-body',
          className
        )
      )}
      {...props}
    >
      {children}
    </table>
  </div>
);

export const TableHeader: React.FC<React.HTMLAttributes<HTMLTableSectionElement>> = ({
  className,
  children,
  ...props
}) => (
  <thead
    className={twMerge(
      clsx('bg-surface-subtle sticky top-0 z-10 border-b border-line', className)
    )}
    {...props}
  >
    {children}
  </thead>
);

export const TableBody: React.FC<React.HTMLAttributes<HTMLTableSectionElement>> = ({
  className,
  children,
  ...props
}) => (
  <tbody className={twMerge(clsx('divide-y divide-line bg-surface', className))} {...props}>
    {children}
  </tbody>
);

export const TableRow: React.FC<React.HTMLAttributes<HTMLTableRowElement>> = ({
  className,
  children,
  ...props
}) => (
  <tr
    className={twMerge(clsx('hover:bg-surface-subtle/80 transition-colors duration-150', className))}
    {...props}
  >
    {children}
  </tr>
);

export interface TableHeadProps extends ThHTMLAttributes<HTMLTableCellElement> {
  density?: 'compact' | 'comfortable';
}

export const TableHead: React.FC<TableHeadProps> = ({
  className,
  density = 'comfortable',
  scope = 'col',
  children,
  ...props
}) => (
  <th
    scope={scope}
    className={twMerge(
      clsx(
        'font-medium text-ink-muted select-none whitespace-nowrap',
        density === 'compact' ? 'px-4 py-2.5 text-label' : 'px-5 py-3 text-label-md',
        className
      )
    )}
    {...props}
  >
    {children}
  </th>
);

export interface TableCellProps extends TdHTMLAttributes<HTMLTableCellElement> {
  density?: 'compact' | 'comfortable';
}

export const TableCell: React.FC<TableCellProps> = ({
  className,
  density = 'comfortable',
  children,
  ...props
}) => (
  <td
    className={twMerge(
      clsx(
        'align-middle text-ink font-normal',
        density === 'compact' ? 'px-4 py-2.5 text-label-md' : 'px-5 py-3.5 text-body',
        className
      )
    )}
    {...props}
  >
    {children}
  </td>
);
