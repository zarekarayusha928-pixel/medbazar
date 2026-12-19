import React, { HTMLAttributes } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  hoverable?: boolean;
  /** Enables subtle radial spotlight border glow on hover (via shared CursorGlow listener) */
  glow?: boolean;
}

export const Card: React.FC<CardProps> = ({
  className,
  hoverable = false,
  glow = true,
  children,
  ...props
}) => {
  return (
    <div
      className={twMerge(
        clsx(
          'bg-surface text-ink rounded-card border border-line transition-colors duration-150',
          glow && 'mb-card-glow',
          hoverable && 'hover:border-line-strong hover:bg-surface-subtle cursor-pointer',
          className
        )
      )}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardHeader: React.FC<HTMLAttributes<HTMLDivElement>> = ({ className, children, ...props }) => (
  <div className={twMerge(clsx('px-5 py-4 border-b border-line flex items-center justify-between gap-3', className))} {...props}>
    {children}
  </div>
);

export const CardTitle: React.FC<HTMLAttributes<HTMLHeadingElement>> = ({ className, children, ...props }) => (
  <h3 className={twMerge(clsx('text-card-title text-ink', className))} {...props}>
    {children}
  </h3>
);

export const CardSubtitle: React.FC<HTMLAttributes<HTMLParagraphElement>> = ({ className, children, ...props }) => (
  <p className={twMerge(clsx('text-label-md text-ink-muted mt-0.5', className))} {...props}>
    {children}
  </p>
);

export const CardBody: React.FC<HTMLAttributes<HTMLDivElement>> = ({ className, children, ...props }) => (
  <div className={twMerge(clsx('px-5 py-4', className))} {...props}>
    {children}
  </div>
);

export const CardFooter: React.FC<HTMLAttributes<HTMLDivElement>> = ({ className, children, ...props }) => (
  <div className={twMerge(clsx('px-5 py-3 border-t border-line bg-surface-subtle rounded-b-card', className))} {...props}>
    {children}
  </div>
);
