import React, { InputHTMLAttributes, forwardRef } from 'react';
import { Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  success?: boolean | string;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      label,
      helperText,
      error,
      success,
      isLoading,
      leftIcon,
      rightIcon,
      id,
      disabled,
      ...props
    },
    ref
  ) => {
    const inputId = id || (label ? label.toLowerCase().replace(/[^a-z0-9]+/g, '-') : undefined);
    const errorId = inputId ? `${inputId}-error` : undefined;
    const helperId = inputId ? `${inputId}-helper` : undefined;

    const hasSuccess = Boolean(success);
    const successMessage = typeof success === 'string' ? success : undefined;

    return (
      <div className="w-full space-y-1.5 text-left">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-label-md text-ink select-none"
          >
            {label}
            {props.required && <span className="text-status-danger ml-1" aria-hidden="true">*</span>}
          </label>
        )}

        <div className="relative rounded-lg">
          {leftIcon && (
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-ink-subtle">
              {leftIcon}
            </div>
          )}

          <input
            ref={ref}
            id={inputId}
            disabled={disabled || isLoading}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : helperText ? helperId : undefined}
            className={twMerge(
              clsx(
                'block w-full rounded-lg border text-body font-sans transition-colors duration-150',
                'bg-surface text-ink placeholder:text-ink-subtle',
                'hover:border-line-strong focus:outline-none focus:ring-2 focus:ring-offset-0',
                'disabled:bg-surface-subtle disabled:text-ink-subtle disabled:border-line disabled:cursor-not-allowed',
                leftIcon ? 'pl-9' : 'pl-3.5',
                rightIcon || isLoading || error || hasSuccess ? 'pr-9' : 'pr-3.5',
                'py-2',
                error
                  ? 'border-status-danger focus:border-status-danger focus:ring-status-danger/20'
                  : hasSuccess
                  ? 'border-status-success focus:border-status-success focus:ring-status-success/20'
                  : 'border-line focus:border-sidebar focus:ring-sidebar/15 dark:focus:border-accent dark:focus:ring-accent/20',
                className
              )
            )}
            {...props}
          />

          <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-ink-subtle">
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-sidebar dark:text-accent" strokeWidth={1.7} />
            ) : error ? (
              <AlertCircle className="w-4 h-4 text-status-danger" strokeWidth={1.7} />
            ) : hasSuccess ? (
              <CheckCircle2 className="w-4 h-4 text-status-success" strokeWidth={1.7} />
            ) : rightIcon ? (
              <div className="pointer-events-auto">{rightIcon}</div>
            ) : null}
          </div>
        </div>

        {error && (
          <p id={errorId} role="alert" className="text-label text-status-danger flex items-center gap-1 mt-1">
            <span>{error}</span>
          </p>
        )}

        {!error && successMessage && (
          <p className="text-label text-status-success flex items-center gap-1 mt-1">
            <span>{successMessage}</span>
          </p>
        )}

        {!error && !successMessage && helperText && (
          <p id={helperId} className="text-label text-ink-muted mt-1">
            {helperText}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
