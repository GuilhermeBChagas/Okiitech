import * as React from 'react';
import { cn } from '@/lib/utils';

export interface TabOption {
  value: string;
  label: string;
}

export interface TabsProps {
  options: readonly TabOption[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export const Tabs = React.forwardRef<HTMLDivElement, TabsProps>(
  ({ options, value, onChange, className }, ref) => (
    <div
      ref={ref}
      role="tablist"
      className={cn('inline-flex rounded-xl bg-surface-muted p-1 gap-1', className)}
    >
      {options.map((opt) => {
        const isActive = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(opt.value)}
            className={cn(
              'min-h-11 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer',
              isActive ? 'bg-surface text-ink shadow-xs' : 'text-muted hover:text-ink',
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  ),
);
Tabs.displayName = 'Tabs';
