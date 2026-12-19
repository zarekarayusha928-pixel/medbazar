import React from 'react';
import { clsx } from 'clsx';

export const Skeleton: React.FC<{ className?: string }> = ({ className }) => (
  <div
    className={clsx('animate-pulse rounded-md bg-line/70', className)}
    aria-hidden="true"
  />
);

export const SkeletonKpiCard: React.FC = () => (
  <div className="bg-surface rounded-card border border-line p-5 space-y-3">
    <div className="flex items-start justify-between gap-3">
      <Skeleton className="h-3.5 w-24" />
      <Skeleton className="h-9 w-9 rounded-lg" />
    </div>
    <Skeleton className="h-7 w-28" />
    <Skeleton className="h-3 w-32" />
  </div>
);

export const SkeletonTableRows: React.FC<{ cols: number; rows?: number }> = ({ cols, rows = 4 }) => (
  <>
    {Array.from({ length: rows }).map((_, rIdx) => (
      <tr key={rIdx}>
        {Array.from({ length: cols }).map((__, cIdx) => (
          <td key={cIdx} className="px-5 py-3.5">
            <Skeleton className={clsx('h-4', cIdx === 0 ? 'w-3/4' : 'w-1/2')} />
          </td>
        ))}
      </tr>
    ))}
  </>
);

export const SkeletonProductCard: React.FC = () => (
  <div className="bg-surface rounded-card border border-line p-4 space-y-3">
    <Skeleton className="h-36 w-full rounded-lg bg-surface-sage" />
    <Skeleton className="h-4 w-3/4" />
    <Skeleton className="h-3 w-1/2" />
    <div className="flex items-center justify-between pt-1">
      <Skeleton className="h-5 w-14" />
      <Skeleton className="h-8 w-16 rounded-lg" />
    </div>
  </div>
);
