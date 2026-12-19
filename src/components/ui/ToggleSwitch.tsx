import React from 'react';
import { clsx } from 'clsx';

export interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  id?: string;
  disabled?: boolean;
  className?: string;
}

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  checked,
  onChange,
  label,
  description,
  id,
  disabled = false,
  className,
}) => {
  return (
    <div className={clsx('flex items-center justify-between gap-4', className)}>
      {(label || description) && (
        <label htmlFor={id} className={clsx('min-w-0 cursor-pointer', disabled && 'opacity-60 cursor-not-allowed')}>
          {label && <span className="block text-body font-medium text-ink">{label}</span>}
          {description && <span className="block text-label-md text-ink-muted mt-0.5">{description}</span>}
        </label>
      )}
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={clsx(
          'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-sidebar dark:focus-visible:ring-accent disabled:opacity-50 disabled:cursor-not-allowed',
          checked
            ? 'bg-accent border-accent'
            : 'bg-surface-subtle border-line-strong'
        )}
      >
        <span
          className={clsx(
            'pointer-events-none inline-block h-[18px] w-[18px] my-auto rounded-full transition-transform duration-150',
            checked
              ? 'translate-x-[21px] bg-accent-ink'
              : 'translate-x-[3px] bg-ink-muted'
          )}
        />
      </button>
    </div>
  );
};
