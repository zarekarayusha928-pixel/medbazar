import React from 'react';
import { AlertOctagon } from 'lucide-react';
import { Button } from './Button';

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Something went wrong',
  message,
  onRetry,
}) => {
  return (
    <div
      className="flex flex-col items-center justify-center p-6 sm:p-8 text-center bg-status-danger-bg border border-status-danger-border rounded-card"
      role="alert"
    >
      <div className="w-10 h-10 rounded-xl bg-tint-red-bg text-status-danger flex items-center justify-center mb-3">
        <AlertOctagon className="w-5 h-5" strokeWidth={1.7} aria-hidden="true" />
      </div>
      <h3 className="text-card-title text-status-danger">{title}</h3>
      <p className="mt-1 text-label-md text-status-danger/90 max-w-md">{message}</p>
      {onRetry && (
        <div className="mt-4">
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}
    </div>
  );
};
