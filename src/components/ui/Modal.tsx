import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  footer,
  size = 'md',
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const sizeClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-2xl',
    full: 'max-w-4xl',
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? 'modal-title' : undefined}
    >
      <div
        className="fixed inset-0 bg-ink/40 backdrop-blur-[2px] transition-opacity duration-150"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="flex min-h-full items-center justify-center p-3 sm:p-4 text-center">
        <div
          className={twMerge(
            clsx(
              'w-full max-h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-3rem)] flex flex-col transform overflow-hidden rounded-card bg-surface text-left align-middle shadow-popover transition-all duration-150 border border-line z-10',
              sizeClasses[size]
            )
          )}
        >
          {title && (
            <div className="flex items-center justify-between border-b border-line px-5 py-4 shrink-0">
              <h3 id="modal-title" className="text-card-title text-ink">{title}</h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal dialog"
                className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-hover hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-sidebar"
              >
                <X className="w-4 h-4" strokeWidth={1.7} aria-hidden="true" />
              </button>
            </div>
          )}

          <div className="px-5 py-5 overflow-y-auto text-body text-ink">{children}</div>

          {footer && (
            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-line bg-surface-subtle px-5 py-3.5 shrink-0">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
