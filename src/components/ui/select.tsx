import * as React from 'react';
import { cn } from '@/lib/utils';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
  label?: string;
  options?: readonly SelectOption[];
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, hasError = false, label, id, options, children, ...props }, ref) => {
    const generatedId = React.useId();
    const selectId = id ?? generatedId;

    const selectEl = (
      <select
        ref={ref}
        id={label ? selectId : id}
        className={cn(
          'min-h-11 w-full rounded-xl border bg-surface-subtle px-3 py-2 text-sm text-ink focus:border-ink focus:outline-none disabled:opacity-50',
          hasError ? 'border-cad-cut' : 'border-border',
          className,
        )}
        {...props}
      >
        {options
          ? options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))
          : children}
      </select>
    );

    if (!label) {
      return selectEl;
    }

    return (
      <div className="space-y-1">
        <label htmlFor={selectId} className="block text-xs font-bold text-muted">
          {label}
        </label>
        {selectEl}
      </div>
    );
  },
);
Select.displayName = 'Select';
