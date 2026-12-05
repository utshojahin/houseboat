import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';

const controlBaseClasses =
  'w-full rounded-[8px] border bg-[var(--bg-surface)] text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] transition-colors duration-150 focus:outline-none focus:border-[var(--accent-primary)] focus:ring-2 focus:ring-[var(--accent-soft)] disabled:bg-[var(--bg-subtle)] disabled:text-[var(--ink-muted)] disabled:cursor-not-allowed';

export interface FormFieldProps {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}

export function FormField({
  label,
  htmlFor,
  hint,
  error,
  required,
  children,
  className,
}: FormFieldProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label
        htmlFor={htmlFor}
        className="text-xs font-medium tracking-[0.01em] text-[var(--ink-secondary)]"
      >
        {label}
        {required ? (
          <span className="ml-0.5 text-[var(--status-danger-text)]" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      {children}
      {error ? (
        <p className="text-xs text-[var(--status-danger-text)]" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-[var(--ink-muted)]">{hint}</p>
      ) : null}
    </div>
  );
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
  leadingIcon?: ReactNode;
}

export function Input({ hasError, leadingIcon, className, id, ...props }: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <div className="relative flex items-center">
      {leadingIcon ? (
        <span
          className="pointer-events-none absolute left-3 flex items-center text-[var(--ink-muted)]"
          aria-hidden="true"
        >
          {leadingIcon}
        </span>
      ) : null}
      <input
        id={inputId}
        aria-invalid={hasError || undefined}
        className={cn(
          controlBaseClasses,
          'h-9 px-3',
          leadingIcon ? 'pl-9' : undefined,
          hasError
            ? 'border-[var(--status-danger-border)] focus:border-[var(--status-danger-text)] focus:ring-[var(--status-danger-bg)]'
            : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]',
          className,
        )}
        {...props}
      />
    </div>
  );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export function Textarea({ hasError, className, ...props }: TextareaProps) {
  return (
    <textarea
      aria-invalid={hasError || undefined}
      className={cn(
        controlBaseClasses,
        'min-h-[96px] px-3 py-2 leading-relaxed',
        hasError
          ? 'border-[var(--status-danger-border)] focus:border-[var(--status-danger-text)] focus:ring-[var(--status-danger-bg)]'
          : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]',
        className,
      )}
      {...props}
    />
  );
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
}

export function Select({ hasError, className, children, ...props }: SelectProps) {
  return (
    <div className="relative">
      <select
        aria-invalid={hasError || undefined}
        className={cn(
          controlBaseClasses,
          'h-9 appearance-none pl-3 pr-8 cursor-pointer',
          hasError
            ? 'border-[var(--status-danger-border)] focus:border-[var(--status-danger-text)] focus:ring-[var(--status-danger-bg)]'
            : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
        aria-hidden="true"
      />
    </div>
  );
}
