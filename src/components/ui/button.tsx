import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '@/lib/utils';

export const buttonVariants = cva(
  'inline-flex min-h-11 select-none touch-manipulation items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        primary: 'bg-ink text-white hover:bg-ink-hover',
        dark: 'bg-ink text-white hover:bg-ink-hover',
        outline: 'border border-border bg-surface text-ink hover:border-ink',
        ghost: 'bg-transparent text-muted hover:bg-kraft-soft hover:text-ink',
      },
      size: {
        default: 'min-h-11 px-4 py-2.5 text-sm',
        sm: 'min-h-11 px-3 py-2 text-xs',
        lg: 'min-h-12 px-6 py-3 text-base',
      },
    },
    defaultVariants: {
      variant: 'dark',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  isLoading?: boolean;
  isFullWidth?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      isLoading = false,
      isFullWidth = false,
      disabled,
      children,
      ...props
    },
    ref,
  ) => {
    return (
      <button
        ref={ref}
        type={props.type ?? 'button'}
        disabled={Boolean(disabled || isLoading)}
        className={cn(buttonVariants({ variant, size }), isFullWidth && 'w-full', className)}
        {...props}
      >
        {children}
      </button>
    );
  },
);
Button.displayName = 'Button';
