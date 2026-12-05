'use client';

import type { ReactNode } from 'react';
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '@/lib/cn';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';

export interface ToastInput {
  title: string;
  description?: string;
  tone?: ToastTone;
  durationMs?: number;
}

interface ToastItem extends ToastInput {
  id: string;
  tone: ToastTone;
}

interface ToastContextValue {
  pushToast: (toast: ToastInput) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const toneStyles: Record<ToastTone, { container: string; icon: ReactNode }> = {
  info: {
    container: 'border-[var(--accent-border)] bg-[var(--bg-surface)]',
    icon: <Info className="h-4 w-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />,
  },
  success: {
    container: 'border-[var(--status-success-border)] bg-[var(--bg-surface)]',
    icon: (
      <CheckCircle2
        className="h-4 w-4 text-[var(--status-success-text)] shrink-0"
        aria-hidden="true"
      />
    ),
  },
  warning: {
    container: 'border-[var(--status-warning-border)] bg-[var(--bg-surface)]',
    icon: (
      <AlertTriangle
        className="h-4 w-4 text-[var(--status-warning-text)] shrink-0"
        aria-hidden="true"
      />
    ),
  },
  error: {
    container: 'border-[var(--status-danger-border)] bg-[var(--bg-surface)]',
    icon: (
      <AlertCircle
        className="h-4 w-4 text-[var(--status-danger-text)] shrink-0"
        aria-hidden="true"
      />
    ),
  },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    ({ title, description, tone = 'info', durationMs = 4500 }: ToastInput) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, tone, durationMs }]);

      if (durationMs > 0) {
        window.setTimeout(() => {
          dismissToast(id);
        }, durationMs);
      }
    },
    [dismissToast],
  );

  const value = useMemo(() => ({ pushToast, dismissToast }), [pushToast, dismissToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-label="Notifications"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      >
        {toasts.map((toast) => {
          const style = toneStyles[toast.tone];
          return (
            <div
              key={toast.id}
              role="status"
              className={cn(
                'pointer-events-auto flex items-start gap-3 rounded-[10px] border p-4 shadow-[var(--shadow-md)]',
                style.container,
              )}
            >
              <div className="mt-0.5">{style.icon}</div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[var(--ink-primary)]">{toast.title}</p>
                {toast.description ? (
                  <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">{toast.description}</p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="rounded-[6px] p-1 text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
