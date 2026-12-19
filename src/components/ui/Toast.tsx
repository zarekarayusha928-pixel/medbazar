import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastMessage {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
}

interface ToastContextType {
  showToast: (title: string, message?: string, type?: ToastType) => void;
  removeToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (title: string, message?: string, type: ToastType = 'info') => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, title, message, type }]);
      setTimeout(() => removeToast(id), 4000);
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={{ showToast, removeToast }}>
      {children}
      <div
        className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-sm z-[70] flex flex-col gap-2 pointer-events-none"
        role="region"
        aria-live="polite"
        aria-label="Notification alerts"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.type === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto flex items-start gap-3 p-3.5 bg-surface rounded-card shadow-popover border border-line transition-all duration-150"
          >
            {toast.type === 'success' && <CheckCircle className="w-4 h-4 text-status-success shrink-0 mt-0.5" strokeWidth={1.7} aria-hidden="true" />}
            {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-status-danger shrink-0 mt-0.5" strokeWidth={1.7} aria-hidden="true" />}
            {toast.type === 'warning' && <AlertTriangle className="w-4 h-4 text-status-warning shrink-0 mt-0.5" strokeWidth={1.7} aria-hidden="true" />}
            {toast.type === 'info' && <Info className="w-4 h-4 text-status-info shrink-0 mt-0.5" strokeWidth={1.7} aria-hidden="true" />}

            <div className="flex-1 min-w-0">
              <h4 className="text-label-md font-semibold text-ink">{toast.title}</h4>
              {toast.message && <p className="text-label text-ink-muted mt-0.5">{toast.message}</p>}
            </div>

            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-ink-subtle hover:text-ink rounded p-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-sidebar"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.7} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};
