import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export type TintVariant = 'lime' | 'green' | 'blue' | 'orange' | 'red' | 'grey' | 'violet';

export const TINT_STYLES: Record<TintVariant, { tile: string; icon: string }> = {
  lime: { tile: 'bg-tint-lime-bg', icon: 'text-tint-lime-fg' },
  green: { tile: 'bg-tint-green-bg', icon: 'text-tint-green-fg' },
  blue: { tile: 'bg-tint-blue-bg', icon: 'text-tint-blue-fg' },
  orange: { tile: 'bg-tint-orange-bg', icon: 'text-tint-orange-fg' },
  red: { tile: 'bg-tint-red-bg', icon: 'text-tint-red-fg' },
  grey: { tile: 'bg-tint-grey-bg', icon: 'text-tint-grey-fg' },
  violet: { tile: 'bg-tint-violet-bg', icon: 'text-tint-violet-fg' },
};

export interface KpiCardProps {
  label: string;
  value: React.ReactNode;
  delta?: React.ReactNode;
  deltaTone?: 'positive' | 'negative' | 'neutral';
  icon?: React.ReactNode;
  tint?: TintVariant;
  onClick?: () => void;
  className?: string;
}

export const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  delta,
  deltaTone = 'neutral',
  icon,
  tint = 'lime',
  onClick,
  className,
}) => {
  const toneCls =
    deltaTone === 'positive'
      ? 'text-status-success'
      : deltaTone === 'negative'
      ? 'text-status-danger'
      : 'text-ink-muted';

  const Tag = onClick ? 'button' : 'div';

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={twMerge(
        clsx(
          'mb-card-glow w-full text-left bg-surface rounded-card border border-line p-5 transition-colors duration-150',
          onClick && 'hover:border-line-strong cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sidebar dark:focus-visible:ring-accent',
          className
        )
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-label-md text-ink-muted">{label}</span>
        {icon && (
          <div
            className={clsx(
              'w-9 h-9 rounded-lg flex items-center justify-center shrink-0',
              TINT_STYLES[tint].tile,
              TINT_STYLES[tint].icon
            )}
            aria-hidden="true"
          >
            {icon}
          </div>
        )}
      </div>

      <div className="mt-1.5 text-kpi text-ink tabular-nums tracking-tight">
        {value}
      </div>

      {delta !== undefined && delta !== null && (
        <div className={clsx('mt-2 text-label font-medium', toneCls)}>
          {delta}
        </div>
      )}
    </Tag>
  );
};
