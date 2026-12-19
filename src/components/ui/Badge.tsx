import React, { HTMLAttributes } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'brand' | 'lime';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: 'sm' | 'md';
  dot?: boolean;
}

export const Badge: React.FC<BadgeProps> = ({
  className,
  variant = 'neutral',
  size = 'md',
  dot = false,
  children,
  ...props
}) => {
  const baseStyles = 'inline-flex items-center font-medium rounded-full whitespace-nowrap leading-none';

  const variants: Record<BadgeVariant, string> = {
    success: 'bg-status-success-bg text-status-success border border-status-success-border',
    warning: 'bg-status-warning-bg text-status-warning border border-status-warning-border',
    danger: 'bg-status-danger-bg text-status-danger border border-status-danger-border',
    info: 'bg-status-info-bg text-status-info border border-status-info-border',
    neutral: 'bg-status-neutral-bg text-status-neutral border border-status-neutral-border',
    brand: 'bg-tint-lime-bg text-tint-lime-fg border border-accent/40',
    lime: 'bg-tint-lime-bg text-tint-lime-fg border border-accent/40',
  };

  const dotColors: Record<BadgeVariant, string> = {
    success: 'bg-status-success',
    warning: 'bg-status-warning',
    danger: 'bg-status-danger',
    info: 'bg-status-info',
    neutral: 'bg-status-neutral',
    brand: 'bg-tint-lime-fg',
    lime: 'bg-tint-lime-fg',
  };

  const sizes = {
    sm: 'px-2.5 py-1 text-[11px] font-medium gap-1.5',
    md: 'px-2.5 py-1 text-label gap-1.5',
  };

  return (
    <span className={twMerge(clsx(baseStyles, variants[variant], sizes[size], className))} {...props}>
      {dot && <span className={clsx('w-1.5 h-1.5 rounded-full shrink-0', dotColors[variant])} aria-hidden="true" />}
      <span>{children}</span>
    </span>
  );
};
