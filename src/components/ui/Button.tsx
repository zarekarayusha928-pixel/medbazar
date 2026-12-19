import React, { ButtonHTMLAttributes, forwardRef } from 'react';
import { Loader2 } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost' | 'success' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      children,
      disabled,
      type = 'button',
      ...props
    },
    ref
  ) => {
    const baseStyles =
      'inline-flex items-center justify-center font-medium rounded-lg transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-sidebar dark:focus-visible:ring-accent disabled:opacity-55 disabled:cursor-not-allowed disabled:pointer-events-none select-none whitespace-nowrap';

    const variants = {
      primary:
        'bg-accent text-accent-ink font-semibold hover:bg-accent-hover active:brightness-95 border border-transparent',
      secondary:
        'bg-surface text-ink hover:bg-surface-hover border border-line',
      outline:
        'bg-surface text-ink hover:bg-surface-hover border border-line',
      dark:
        'bg-sidebar text-white hover:bg-sidebar-hover border border-transparent',
      danger:
        'bg-status-danger text-white hover:opacity-90 border border-transparent',
      ghost:
        'bg-transparent text-ink-muted hover:text-ink hover:bg-surface-hover border border-transparent',
      success:
        'bg-status-success text-white hover:opacity-90 border border-transparent',
    };

    const sizes = {
      sm: 'text-label-md px-3 py-1.5 gap-1.5 min-h-[32px]',
      md: 'text-body px-4 py-2 gap-2 min-h-[38px]',
      lg: 'text-body font-semibold px-5 py-2.5 gap-2 min-h-[44px]',
    };

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        aria-busy={isLoading}
        className={twMerge(clsx(baseStyles, variants[variant], sizes[size], className))}
        {...props}
      >
        {isLoading && <Loader2 className="w-4 h-4 animate-spin text-current shrink-0" strokeWidth={1.7} aria-hidden="true" />}
        {!isLoading && leftIcon && <span className="shrink-0 inline-flex items-center" aria-hidden="true">{leftIcon}</span>}
        <span>{children}</span>
        {!isLoading && rightIcon && <span className="shrink-0 inline-flex items-center" aria-hidden="true">{rightIcon}</span>}
      </button>
    );
  }
);

Button.displayName = 'Button';
