import React from 'react';
import { clsx } from 'clsx';

export interface PageHeaderProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  badge,
  actions,
  className,
}) => (
  <div
    className={clsx(
      'flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4',
      className
    )}
  >
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2.5">
        <h1 className="text-page-title text-ink truncate">{title}</h1>
        {badge}
      </div>
      {subtitle && (
        <p className="text-body text-ink-muted mt-0.5">{subtitle}</p>
      )}
    </div>
    {actions && (
      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        {actions}
      </div>
    )}
  </div>
);
