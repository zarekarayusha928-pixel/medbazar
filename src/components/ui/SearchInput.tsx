import React, { InputHTMLAttributes } from 'react';
import { Search, X } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface SearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  value: string;
  onChange: (value: string) => void;
  onClear?: () => void;
}

export const SearchInput: React.FC<SearchInputProps> = ({
  value,
  onChange,
  onClear,
  placeholder = 'Search medicines, generic names, brands...',
  className,
  ...props
}) => {
  return (
    <div className="relative w-full">
      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-ink-subtle">
        <Search className="w-4 h-4" strokeWidth={1.7} aria-hidden="true" />
      </div>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={twMerge(
          clsx(
            'w-full pl-9 pr-9 py-2 rounded-lg border border-line text-body bg-surface-subtle text-ink placeholder:text-ink-subtle hover:border-line-strong transition-colors duration-150 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-sidebar/15 focus:border-sidebar dark:focus:ring-accent/20 dark:focus:border-accent',
            className
          )
        )}
        {...props}
      />
      {value && (
        <button
          type="button"
          onClick={() => {
            onChange('');
            if (onClear) onClear();
          }}
          aria-label="Clear search input"
          className="absolute inset-y-0 right-0 pr-3 flex items-center text-ink-subtle hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-sidebar rounded"
        >
          <X className="w-4 h-4" strokeWidth={1.7} aria-hidden="true" />
        </button>
      )}
    </div>
  );
};
