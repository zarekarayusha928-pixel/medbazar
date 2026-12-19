import React from 'react';
import { PackageOpen } from 'lucide-react';
import { Button } from './Button';

export interface EmptyStateProps {
  title: string;
  description: string;
  icon?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  icon,
  actionLabel,
  onAction,
}) => {
  return (
    <div className="flex flex-col items-center justify-center p-6 sm:p-10 text-center border border-dashed border-line-strong rounded-card bg-surface-subtle">
      <div className="w-12 h-12 rounded-xl bg-tint-grey-bg text-tint-grey-fg flex items-center justify-center mb-3 shrink-0">
        {icon || <PackageOpen className="w-6 h-6" strokeWidth={1.7} aria-hidden="true" />}
      </div>
      <h3 className="text-card-title text-ink">{title}</h3>
      <p className="mt-1 text-label-md text-ink-muted max-w-md">{description}</p>
      {actionLabel && onAction && (
        <div className="mt-4">
          <Button onClick={onAction} size="sm">
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
};
