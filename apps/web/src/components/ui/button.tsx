'use client';

import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  iconLeft?: ReactNode;
  iconRight?: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--accent-primary)] text-white border border-transparent shadow-[var(--shadow-xs)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-55',
  secondary:
    'bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-subtle)] shadow-[var(--shadow-xs)] hover:bg-[var(--bg-subtle)] hover:border-[var(--border-strong)] disabled:opacity-55',
  ghost:
    'bg-transparent text-[var(--ink-secondary)] border border-transparent hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] disabled:opacity-55',
  danger:
    'bg-[var(--status-danger-text)] text-white border border-transparent shadow-[var(--shadow-xs)] hover:bg-[#7f1d1d] disabled:opacity-55',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-[6px]',
  md: 'h-9 px-4 text-sm gap-2 rounded-[8px]',
  lg: 'h-11 px-5 text-sm gap-2 rounded-[8px]',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  iconLeft,
  iconRight,
  className,
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  const isDisabled = Boolean(disabled || loading);

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex items-center justify-center font-medium tracking-[-0.01em] transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed select-none whitespace-nowrap',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" /> : iconLeft}
      {children}
      {!loading ? iconRight : null}
    </button>
  );
}
