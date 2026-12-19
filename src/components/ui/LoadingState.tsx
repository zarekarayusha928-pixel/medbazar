import React from 'react';
import { Loader2 } from 'lucide-react';

export interface LoadingStateProps {
  message?: string;
}

export const LoadingState: React.FC<LoadingStateProps> = ({ message = 'Loading data...' }) => {
  return (
    <div className="flex flex-col items-center justify-center p-12 text-center min-h-[200px]">
      <Loader2 className="w-7 h-7 animate-spin text-sidebar dark:text-accent mb-3" strokeWidth={1.7} />
      <p className="text-label-md text-ink-muted">{message}</p>
    </div>
  );
};
