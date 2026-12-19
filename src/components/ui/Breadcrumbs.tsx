import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface BreadcrumbsProps {
  items: BreadcrumbItem[];
}

export const Breadcrumbs: React.FC<BreadcrumbsProps> = ({ items }) => {
  return (
    <nav className="flex items-center gap-1.5 text-label-md text-ink-muted py-1.5" aria-label="Breadcrumb">
      <Link
        to="/"
        aria-label="Home"
        className="text-ink-subtle hover:text-ink transition-colors focus-visible:ring-2 focus-visible:ring-sidebar rounded"
      >
        <Home className="w-3.5 h-3.5" strokeWidth={1.7} aria-hidden="true" />
      </Link>
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        return (
          <React.Fragment key={index}>
            <ChevronRight className="w-3.5 h-3.5 text-ink-subtle shrink-0" strokeWidth={1.7} aria-hidden="true" />
            {isLast || !item.href ? (
              <span className="font-medium text-ink" aria-current={isLast ? 'page' : undefined}>
                {item.label}
              </span>
            ) : (
              <Link
                to={item.href}
                className="hover:text-ink transition-colors focus-visible:ring-2 focus-visible:ring-sidebar rounded"
              >
                {item.label}
              </Link>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
};
