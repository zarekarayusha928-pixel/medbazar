import React from 'react';
import { clsx } from 'clsx';

export interface TabItem {
  id: string;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

export interface TabsProps {
  tabs: TabItem[];
  activeTab: string;
  onChange: (id: string) => void;
  variant?: 'line' | 'pills';
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({ tabs, activeTab, onChange, variant = 'line', className }) => {
  if (variant === 'pills') {
    return (
      <div className={clsx('flex flex-wrap gap-1 p-1 bg-canvas border border-line rounded-lg w-fit', className)} role="tablist">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(tab.id)}
              className={clsx(
                'flex items-center gap-2 px-3 py-1.5 rounded-md text-label-md transition-colors duration-150 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-sidebar',
                isActive
                  ? 'bg-surface text-ink font-semibold border border-line shadow-card'
                  : 'text-ink-muted hover:text-ink border border-transparent'
              )}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={clsx(
                    'px-1.5 py-0.5 rounded-full text-[11px] tabular-nums',
                    isActive ? 'bg-surface-subtle text-ink' : 'bg-surface/60 text-ink-muted'
                  )}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className={clsx('border-b border-line', className)}>
      <nav className="-mb-px flex gap-6 overflow-x-auto" aria-label="Tabs" role="tablist">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(tab.id)}
              className={clsx(
                'flex items-center gap-2 py-3 border-b-2 text-body whitespace-nowrap transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-sidebar',
                isActive
                  ? 'border-sidebar dark:border-accent text-ink font-semibold'
                  : 'border-transparent text-ink-muted hover:text-ink hover:border-line-strong'
              )}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={clsx(
                    'px-2 py-0.5 rounded-full text-label tabular-nums',
                    isActive ? 'bg-tint-lime-bg text-tint-lime-fg' : 'bg-surface-subtle text-ink-muted'
                  )}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
