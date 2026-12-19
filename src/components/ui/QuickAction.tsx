import React from 'react';
import { Link } from 'react-router-dom';
import { clsx } from 'clsx';
import { TintVariant } from './KpiCard';

const QUICK_ACTION_TINTS: Record<TintVariant, string> = {
  lime: 'bg-accent text-accent-ink',
  green: 'bg-status-success text-white',
  blue: 'bg-tint-blue-fg text-white',
  orange: 'bg-tint-orange-fg text-white',
  red: 'bg-status-danger text-white',
  grey: 'bg-tint-grey-fg text-white',
  violet: 'bg-tint-violet-fg text-white',
};

export interface QuickActionProps {
  label: string;
  icon: React.ReactNode;
  tint?: TintVariant;
  to?: string;
  onClick?: () => void;
  className?: string;
}

export const QuickAction: React.FC<QuickActionProps> = ({
  label,
  icon,
  tint = 'lime',
  to,
  onClick,
  className,
}) => {
  const inner = (
    <>
      <div
        className={clsx(
          'w-11 h-11 rounded-xl flex items-center justify-center transition-transform duration-150 group-hover:scale-[1.04]',
          QUICK_ACTION_TINTS[tint]
        )}
        aria-hidden="true"
      >
        {icon}
      </div>
      <span className="text-label-md font-medium text-ink text-center leading-tight">
        {label}
      </span>
    </>
  );

  const sharedClasses = clsx(
    'group flex flex-col items-center justify-center gap-2.5 p-3 rounded-xl hover:bg-surface-subtle transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-sidebar',
    className
  );

  if (to) {
    return (
      <Link to={to} className={sharedClasses}>
        {inner}
      </Link>
    );
  }

  return (
    <button type="button" onClick={onClick} className={sharedClasses}>
      {inner}
    </button>
  );
};
