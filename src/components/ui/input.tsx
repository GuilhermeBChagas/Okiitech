import * as React from 'react';
import { cn } from '@/lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
  label?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, hasError = false, label, id, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;

    const inputEl = (
      <input
        ref={ref}
        id={label ? inputId : id}
        className={cn(
          'min-h-11 w-full rounded-xl border bg-surface-subtle px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none disabled:opacity-50',
          hasError ? 'border-cad-cut' : 'border-border',
          className,
        )}
        {...props}
      />
    );

    if (!label) {
      return inputEl;
    }

    return (
      <div className="space-y-1">
        <label htmlFor={inputId} className="block text-xs font-bold text-muted">
          {label}
        </label>
        {inputEl}
      </div>
    );
  },
);
Input.displayName = 'Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, hasError = false, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'min-h-16 w-full rounded-xl border bg-surface-subtle px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none disabled:opacity-50',
        hasError ? 'border-cad-cut' : 'border-border',
        className,
      )}
      {...props}
    />
  ),
);
Textarea.displayName = 'Textarea';
