import React, { TextareaHTMLAttributes, forwardRef } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  helperText?: string;
  error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, helperText, error, id, rows = 3, ...props }, ref) => {
    const textareaId = id || (label ? label.toLowerCase().replace(/[^a-z0-9]+/g, '-') : undefined);
    const errorId = textareaId ? `${textareaId}-error` : undefined;
    const helperId = textareaId ? `${textareaId}-helper` : undefined;

    return (
      <div className="w-full space-y-1.5 text-left">
        {label && (
          <label htmlFor={textareaId} className="block text-label-md text-ink select-none">
            {label}
            {props.required && <span className="text-status-danger ml-1" aria-hidden="true">*</span>}
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          rows={rows}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : helperText ? helperId : undefined}
          className={twMerge(
            clsx(
              'block w-full rounded-lg border text-body py-2 px-3 bg-surface text-ink placeholder:text-ink-subtle transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-offset-0 disabled:bg-surface-subtle disabled:text-ink-subtle disabled:cursor-not-allowed resize-y',
              error
                ? 'border-status-danger focus:border-status-danger focus:ring-status-danger/20'
                : 'border-line hover:border-line-strong focus:border-sidebar focus:ring-sidebar/15 dark:focus:border-accent dark:focus:ring-accent/20',
              className
            )
          )}
          {...props}
        />
        {error && <p id={errorId} role="alert" className="text-label text-status-danger">{error}</p>}
        {!error && helperText && <p id={helperId} className="text-label text-ink-muted">{helperText}</p>}
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';
