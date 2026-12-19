import React from 'react';
import { clsx } from 'clsx';

export interface BrandLogoProps {
  /** 'dark' renders white wordmark (for dark sidebar/banners); 'light' renders ink wordmark; 'auto' follows active theme */
  variant?: 'dark' | 'light' | 'auto';
  /** When true, shows only the lime capsule icon mark (e.g., collapsed sidebar) */
  iconOnly?: boolean;
  subtitle?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'auto',
  iconOnly = false,
  subtitle,
  size = 'md',
  className,
}) => {
  const iconSize = size === 'sm' ? 'w-8 h-8' : 'w-9 h-9';
  const textColor =
    variant === 'dark'
      ? 'text-white'
      : variant === 'light'
      ? 'text-ink'
      : 'text-ink';

  return (
    <span className={clsx('inline-flex items-center gap-2.5 min-w-0 select-none', className)}>
      <img
        src="/brand/logo-icon.svg"
        alt="Med Bazar"
        className={clsx(iconSize, 'shrink-0 rounded-[10px]')}
      />
      {!iconOnly && (
        <span className="min-w-0 leading-tight">
          <span
            className={clsx(
              'block font-bold tracking-[-0.02em] truncate',
              size === 'sm' ? 'text-[15px]' : 'text-[16px]',
              textColor
            )}
          >
            Med Bazar
          </span>
          {subtitle && (
            <span
              className={clsx(
                'block text-[11px] truncate mt-0.5',
                variant === 'dark' ? 'text-sidebar-muted' : 'text-ink-muted'
              )}
            >
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
};
