import React, { SelectHTMLAttributes, forwardRef } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: SelectOption[];
  error?: string;
  helperText?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, options, error, helperText, id, ...props }, ref) => {
    const selectId = id || (label ? label.toLowerCase().replace(/[^a-z0-9]+/g, '-') : undefined);
    const errorId = selectId ? `${selectId}-error` : undefined;
    const helperId = selectId ? `${selectId}-helper` : undefined;

    return (
      <div className="w-full space-y-1.5 text-left">
        {label && (
          <label htmlFor={selectId} className="block text-label-md text-ink">
            {label}
            {props.required && <span className="text-status-danger ml-1" aria-hidden="true">*</span>}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : helperText ? helperId : undefined}
          className={twMerge(
            clsx(
              'block w-full rounded-lg border text-body py-2 px-3 transition-colors duration-150 bg-surface text-ink focus:outline-none focus:ring-2 focus:ring-offset-0 disabled:bg-surface-subtle disabled:text-ink-subtle disabled:border-line disabled:cursor-not-allowed',
              error
                ? 'border-status-danger focus:border-status-danger focus:ring-status-danger/20'
                : 'border-line hover:border-line-strong focus:border-sidebar focus:ring-sidebar/15 dark:focus:border-accent dark:focus:ring-accent/20',
              className
            )
          )}
          {...props}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </option>
          ))}
        </select>
        {error && <p id={errorId} role="alert" className="text-label text-status-danger">{error}</p>}
        {!error && helperText && <p id={helperId} className="text-label text-ink-muted">{helperText}</p>}
      </div>
    );
  }
);

Select.displayName = 'Select';
